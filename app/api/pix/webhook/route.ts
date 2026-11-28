import { configured, db } from "@/lib/server/db";
import { assinaturaValida, confirmarPagamento, getAgendamento, mpGet, mpToken } from "@/lib/server/pix";

// Notificação do Mercado Pago. Só é aceita com assinatura válida; o status real é consultado
// direto no Mercado Pago antes de marcar como pago.
export async function POST(req: Request) {
  if (!configured() || !mpToken()) return new Response("off", { status: 503 });
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { data?: { id?: string | number }; type?: string; action?: string };
  const dataId = String(url.searchParams.get("data.id") ?? body.data?.id ?? "");
  if (!dataId || !assinaturaValida(req, dataId)) return new Response("assinatura inválida", { status: 401 });
  const evId = `${req.headers.get("x-request-id") ?? ""}:${dataId}:${body.action ?? ""}`;
  const { error } = await db().from("webhook_events").insert({ id: evId });
  if (error) return new Response("ok", { status: 200 }); // já processado
  const p = await mpGet(dataId);
  const ref = p?.external_reference ? String(p.external_reference) : "";
  const a = ref ? await getAgendamento(ref) : null;
  if (a) await confirmarPagamento({ ...a, mpId: a.mpId ?? dataId });
  return new Response("ok", { status: 200 });
}
