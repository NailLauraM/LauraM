import "server-only";
import { after } from "next/server";
import { db } from "./db";
import { enviarWhatsApp, provedorAtivo } from "./whatsapp";
import { ATRASO_DEPOIS, lerMensagens, mensagensAgendadasDevidas, mensagensPagamento, type Devido } from "@/lib/lembretes";
import { addDays, type Agendamento } from "@/lib/domain";

const MAX_TENTATIVAS = 3;
type Linha = { agendamento_id: string; mensagem_id: string; status: "enviando" | "enviado" | "falhou"; tentativas: number };

async function lerAvaliacao(): Promise<string> {
  const { data } = await db().from("records").select("data").eq("collection", "doc").eq("id", "settings").maybeSingle();
  return String((data as { data?: { v?: { linkAvaliacao?: string } } } | null)?.data?.v?.linkAvaliacao ?? "");
}

async function lerListaMensagens() {
  const { data } = await db().from("records").select("data").eq("collection", "doc").eq("id", "mensagens").maybeSingle();
  return lerMensagens((data as { data?: { v?: unknown } } | null)?.data?.v);
}

/** Envia cada mensagem devida uma única vez: a chave única (agendamento, mensagem) impede duplicar, mesmo com execuções simultâneas. */
async function enviarDevidos(devidos: Devido[], existentes: Map<string, Linha>) {
  const r = { enviados: 0, falhas: 0 };
  for (const d of devidos) {
    const ant = existentes.get(`${d.agendamento.id}:${d.mensagem.id}`);
    const base = { agendamento_id: d.agendamento.id, mensagem_id: d.mensagem.id, telefone: d.telefone, texto: d.texto };
    let ok = false;
    if (!ant) {
      const x = await db().from("mensagens_envios").upsert({ ...base, status: "enviando" }, { onConflict: "agendamento_id,mensagem_id", ignoreDuplicates: true }).select("id");
      ok = !x.error && (x.data?.length ?? 0) > 0;
    } else {
      const x = await db().from("mensagens_envios").update({ status: "enviando", tentativas: ant.tentativas + 1, telefone: d.telefone, texto: d.texto, atualizado_em: new Date().toISOString() })
        .eq("agendamento_id", d.agendamento.id).eq("mensagem_id", d.mensagem.id).eq("status", "falhou").eq("tentativas", ant.tentativas).select("id");
      ok = !x.error && (x.data?.length ?? 0) > 0;
    }
    if (!ok) continue;
    const fim = (p: Record<string, unknown>) => db().from("mensagens_envios").update({ ...p, atualizado_em: new Date().toISOString() }).eq("agendamento_id", d.agendamento.id).eq("mensagem_id", d.mensagem.id);
    if (!d.telefone) { await fim({ status: "falhou", tentativas: MAX_TENTATIVAS, erro: "Telefone da cliente inválido." }); r.falhas++; continue; }
    const res = await enviarWhatsApp({ telefone: d.telefone, texto: d.texto, vars: d.vars, ordem: d.ordem, modelo: d.mensagem.modeloMeta, mensagemId: d.mensagem.id, agendamentoId: d.agendamento.id });
    if (res.ok) { await fim({ status: "enviado", enviado_em: new Date().toISOString(), provider_id: res.id ?? null, erro: null }); r.enviados++; }
    else { await fim({ status: "falhou", erro: res.erro }); r.falhas++; }
  }
  return r;
}

async function linhasDe(ids: string[]) {
  if (!ids.length) return new Map<string, Linha>();
  const { data } = await db().from("mensagens_envios").select("agendamento_id, mensagem_id, status, tentativas").in("agendamento_id", ids);
  return new Map(((data ?? []) as Linha[]).map((l) => [`${l.agendamento_id}:${l.mensagem_id}`, l]));
}
// já registrados (enviado, em andamento ou falha definitiva) não voltam; falha com tentativas sobrando pode tentar de novo
const naoRepetir = (m: Map<string, Linha>) => new Set([...m].filter(([, l]) => !(l.status === "falhou" && l.tentativas < MAX_TENTATIVAS)).map(([k]) => k));

/** Roda a cada poucos minutos: lembretes "antes do atendimento" e reenvio de "pagamento confirmado" que falhou. */
export async function rodarLembretes(agora = Date.now()) {
  const resumo = { devidos: 0, enviados: 0, falhas: 0, provedor: provedorAtivo(), pausado: "" };
  const msgs = await lerListaMensagens();
  if (!msgs.some((m) => m.ativo)) { resumo.pausado = "todas as mensagens desligadas"; return resumo; }

  // envio interrompido no meio (ex.: função cortada): marca como falha final, sem reenviar, para nunca duplicar
  await db().from("mensagens_envios").update({ status: "falhou", tentativas: MAX_TENTATIVAS, erro: "Interrompido; não reenviado para evitar duplicar.", atualizado_em: new Date().toISOString() })
    .eq("status", "enviando").lt("atualizado_em", new Date(agora - 15 * 60_000).toISOString());

  const hoje = new Date(agora).toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
  const avaliacao = await lerAvaliacao();
  const dias = (g: string) => Math.ceil(Math.max(0, ...msgs.filter((m) => m.gatilho === g && m.ativo).map((m) => m.minutosAntes)) / 1440);
  const desde = addDays(hoje, -(dias("depois") + Math.ceil(ATRASO_DEPOIS / 86_400_000) + 1));
  const { data } = await db().from("records").select("data").eq("collection", "agenda").gte("data->>data", desde).lte("data->>data", addDays(hoje, dias("antes") + 1));
  const agenda = ((data ?? []) as { data: Agendamento }[]).map((r) => r.data);
  if (!agenda.length) return resumo;

  const existentes = await linhasDe(agenda.map((a) => a.id));
  const jaTem = naoRepetir(existentes);
  const devidos = mensagensAgendadasDevidas(agenda, msgs, agora, jaTem, avaliacao);
  // pagamento confirmado há pouco (a chamada direta do webhook pode ter falhado)
  for (const a of agenda) if (a.pagoEm && agora - Date.parse(a.pagoEm) < 2 * 3600_000) devidos.push(...mensagensPagamento(a, msgs, agora, avaliacao).filter((d) => !jaTem.has(`${a.id}:${d.mensagem.id}`)));
  resumo.devidos = devidos.length;
  if (!devidos.length) return resumo;
  if (!resumo.provedor) { resumo.pausado = "nenhum provedor de WhatsApp configurado"; return resumo; }
  Object.assign(resumo, await enviarDevidos(devidos, existentes));
  return resumo;
}

/** Chamado quando o sinal é confirmado: avisa a cliente que o horário está reservado. Nunca derruba o fluxo de pagamento. */
export function avisarPagamentoConfirmado(a: Agendamento) {
  const tarefa = async () => {
    try {
      if (!provedorAtivo()) return;
      const devidos = mensagensPagamento(a, await lerListaMensagens(), Date.now(), await lerAvaliacao());
      if (!devidos.length) return;
      const ex = await linhasDe([a.id]);
      const jaTem = naoRepetir(ex);
      await enviarDevidos(devidos.filter((d) => !jaTem.has(`${a.id}:${d.mensagem.id}`)), ex);
    } catch (e) { console.error("mensagem de pagamento", e); }
  };
  try { after(tarefa); } catch { void tarefa(); }
}

/** Atendimento remarcado: apaga o registro dos lembretes "antes/depois" já enviados (ou pendentes) da data antiga, para que saiam de novo na data nova. A mensagem de pagamento confirmado não se repete. */
export async function reiniciarLembretes(agendamentoId: string) {
  const msgs = await lerListaMensagens();
  const manter = msgs.filter((m) => m.gatilho === "pagamento").map((m) => m.id);
  let q = db().from("mensagens_envios").delete().eq("agendamento_id", agendamentoId).neq("status", "enviando");
  if (manter.length) q = q.not("mensagem_id", "in", `(${manter.map((i) => `"${i.replace(/"/g, "")}"`).join(",")})`);
  const { error } = await q;
  if (error) throw error;
}
