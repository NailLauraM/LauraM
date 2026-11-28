import { err, isAdmin, json, sessaoAtual } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { provedorAtivo } from "@/lib/server/whatsapp";

// Status dos lembretes para a administradora (somente leitura).
export async function GET(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!isAdmin(await sessaoAtual(req))) return err("Acesso negado.", 403);
  const { data } = await db().from("lembretes_envios").select("agendamento_id, tipo, status, erro, tentativas, criado_em, enviado_em").order("criado_em", { ascending: false }).limit(30);
  const rows = (data ?? []) as { agendamento_id: string; tipo: string; status: string; erro: string | null; tentativas: number; criado_em: string; enviado_em: string | null }[];
  const ids = [...new Set(rows.map((r) => r.agendamento_id))];
  const { data: ag } = ids.length ? await db().from("records").select("id, data").eq("collection", "agenda").in("id", ids) : { data: [] };
  const info = new Map(((ag ?? []) as { id: string; data: { clienteNome?: string; data?: string; hora?: string } }[]).map((r) => [r.id, r.data]));
  return json({
    provedor: provedorAtivo(),
    envios: rows.map((r) => ({ tipo: r.tipo, status: r.status, erro: r.erro, tentativas: r.tentativas, quando: r.enviado_em ?? r.criado_em, cliente: info.get(r.agendamento_id)?.clienteNome ?? "", data: info.get(r.agendamento_id)?.data ?? "", hora: info.get(r.agendamento_id)?.hora ?? "" })),
  });
}
