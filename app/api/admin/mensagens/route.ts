import { err, isAdmin, json, sessaoAtual } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { provedorAtivo, statusModelos } from "@/lib/server/whatsapp";

// Status das mensagens automáticas para a administradora (somente leitura): últimos envios e situação dos modelos na Meta.
export async function GET(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!isAdmin(await sessaoAtual(req))) return err("Acesso negado.", 403);
  const { data } = await db().from("mensagens_envios").select("agendamento_id, mensagem_id, status, erro, tentativas, criado_em, enviado_em").order("criado_em", { ascending: false }).limit(30);
  const rows = (data ?? []) as { agendamento_id: string; mensagem_id: string; status: string; erro: string | null; tentativas: number; criado_em: string; enviado_em: string | null }[];
  const ids = [...new Set(rows.map((r) => r.agendamento_id))];
  const { data: ag } = ids.length ? await db().from("records").select("id, data").eq("collection", "agenda").in("id", ids) : { data: [] };
  const info = new Map(((ag ?? []) as { id: string; data: { clienteNome?: string; data?: string; hora?: string } }[]).map((r) => [r.id, r.data]));
  const { data: hb } = await db().from("records").select("data").eq("collection", "doc").eq("id", "cron-lembretes").maybeSingle();
  const ultimaCron = Number((hb?.data as { ultima?: number } | null)?.ultima) || null;
  return json({
    ultimaCron,
    provedor: provedorAtivo(),
    modelos: await statusModelos(), // null = não dá para consultar (falta META_WA_WABA_ID); aí o status é manual
    envios: rows.map((r) => ({ mensagemId: r.mensagem_id, status: r.status, erro: r.erro, tentativas: r.tentativas, quando: r.enviado_em ?? r.criado_em, cliente: info.get(r.agendamento_id)?.clienteNome ?? "", data: info.get(r.agendamento_id)?.data ?? "", hora: info.get(r.agendamento_id)?.hora ?? "" })),
  });
}
