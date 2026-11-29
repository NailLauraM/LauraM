import { err, json, onlyDigits, sessaoAtual, sameOrigin } from "@/lib/server/auth";
import { configured } from "@/lib/server/db";
import { avisarPagamentoConfirmado } from "@/lib/server/lembretes";
import type { Agendamento } from "@/lib/domain";
import { getAgendamento, getSettings, salvarAgendamento, simulacaoLigada, sinalDe } from "@/lib/server/pix";

// SOMENTE para demonstração: existe apenas se PIX_SIMULATION=true e não há token do Mercado Pago.
// Em produção (com MP_ACCESS_TOKEN) esta rota responde 404.
export async function POST(req: Request) {
  if (!configured() || !simulacaoLigada()) return err("Não encontrado.", 404);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  const s = await sessaoAtual(req);
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  const a = id ? await getAgendamento(String(id)) : null;
  if (!s || !a || (s.role !== "admin" && onlyDigits(String(a.clienteWhats)) !== s.phone)) return err("Não encontrado.", 404);
  const sinal = sinalDe(Number(a.valor), await getSettings());
  const novo = { ...a, pago: sinal >= Number(a.valor) ? "total" : "sinal", pagoEm: new Date().toISOString(), simulado: true };
  delete (novo as Record<string, unknown>).expira;
  await salvarAgendamento(novo);
  avisarPagamentoConfirmado(novo as unknown as Agendamento);
  return json({ ok: true });
}
