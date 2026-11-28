import "server-only";
import { db } from "./db";
import { getSettings } from "./pix";
import { enviarWhatsApp, provedorAtivo } from "./whatsapp";
import { lembretesDevidos, type TipoLembrete } from "@/lib/lembretes";
import { addDays, type Agendamento } from "@/lib/domain";

const MAX_TENTATIVAS = 3;
type Linha = { agendamento_id: string; tipo: TipoLembrete; status: "enviando" | "enviado" | "falhou"; tentativas: number };

/**
 * Calcula e envia os lembretes devidos agora. Seguro para rodar a cada poucos minutos e em paralelo:
 * a tabela lembretes_envios tem chave única (agendamento, tipo), então cada lembrete sai uma única vez.
 */
export async function rodarLembretes(agora = Date.now()) {
  const s = await getSettings();
  const resumo = { devidos: 0, enviados: 0, falhas: 0, provedor: provedorAtivo(), pausado: "" };
  if (!s.lembrete24h && !s.lembrete3h) { resumo.pausado = "lembretes desligados"; return resumo; }

  // envio interrompido no meio (ex.: função cortada): marca como falha final, sem reenviar, para nunca duplicar
  await db().from("lembretes_envios").update({ status: "falhou", tentativas: MAX_TENTATIVAS, erro: "Interrompido; não reenviado para evitar duplicar.", atualizado_em: new Date().toISOString() })
    .eq("status", "enviando").lt("atualizado_em", new Date(agora - 15 * 60_000).toISOString());

  // só agendamentos de hoje até ~2 dias à frente (fuso do studio)
  const hoje = new Date(agora).toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
  const { data } = await db().from("records").select("data").eq("collection", "agenda").gte("data->>data", hoje).lte("data->>data", addDays(hoje, 2));
  const agenda = ((data ?? []) as { data: Agendamento }[]).map((r) => r.data);
  if (!agenda.length) return resumo;

  const { data: linhas } = await db().from("lembretes_envios").select("agendamento_id, tipo, status, tentativas").in("agendamento_id", agenda.map((a) => a.id));
  const existentes = new Map(((linhas ?? []) as Linha[]).map((l) => [`${l.agendamento_id}:${l.tipo}`, l]));
  // já registrados (enviado, em andamento ou falha definitiva) não voltam; falha com tentativas sobrando pode tentar de novo
  const jaTem = new Set([...existentes].filter(([, l]) => !(l.status === "falhou" && l.tentativas < MAX_TENTATIVAS)).map(([k]) => k));

  const devidos = lembretesDevidos(agenda, s, agora, jaTem);
  resumo.devidos = devidos.length;
  if (!devidos.length) return resumo;
  if (!resumo.provedor) { resumo.pausado = "nenhum provedor de WhatsApp configurado"; return resumo; }

  for (const d of devidos) {
    const key = `${d.agendamento.id}:${d.tipo}`;
    const ant = existentes.get(key);
    const base = { agendamento_id: d.agendamento.id, tipo: d.tipo, telefone: d.telefone, mensagem: d.texto };
    // reserva a vez (impede envio duplo mesmo com duas execuções ao mesmo tempo)
    let ok = false;
    if (!ant) {
      const r = await db().from("lembretes_envios").upsert({ ...base, status: "enviando" }, { onConflict: "agendamento_id,tipo", ignoreDuplicates: true }).select("id");
      ok = !r.error && (r.data?.length ?? 0) > 0;
    } else {
      const r = await db().from("lembretes_envios").update({ status: "enviando", tentativas: ant.tentativas + 1, telefone: d.telefone, mensagem: d.texto, atualizado_em: new Date().toISOString() })
        .eq("agendamento_id", d.agendamento.id).eq("tipo", d.tipo).eq("status", "falhou").eq("tentativas", ant.tentativas).select("id");
      ok = !r.error && (r.data?.length ?? 0) > 0;
    }
    if (!ok) continue;

    const fim = (p: Record<string, unknown>) => db().from("lembretes_envios").update({ ...p, atualizado_em: new Date().toISOString() }).eq("agendamento_id", d.agendamento.id).eq("tipo", d.tipo);
    if (!d.telefone) { await fim({ status: "falhou", tentativas: MAX_TENTATIVAS, erro: "Telefone da cliente inválido." }); resumo.falhas++; continue; }
    const res = await enviarWhatsApp({ telefone: d.telefone, texto: d.texto, vars: d.vars, tipo: d.tipo, agendamentoId: d.agendamento.id });
    if (res.ok) { await fim({ status: "enviado", enviado_em: new Date().toISOString(), provider_id: res.id ?? null, erro: null }); resumo.enviados++; }
    else { await fim({ status: "falhou", erro: res.erro }); resumo.falhas++; }
  }
  return resumo;
}
