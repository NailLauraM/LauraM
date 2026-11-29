import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { defaultSettings, type Settings } from "@/lib/domain";
import type { Rec } from "./records";
import { avisarPagamentoConfirmado } from "./lembretes";
import type { Agendamento } from "@/lib/domain";

export const mpToken = () => process.env.MP_ACCESS_TOKEN;
export const simulacaoLigada = () => !mpToken() && process.env.PIX_SIMULATION === "true";

export async function getAgendamento(id: string): Promise<Rec | null> {
  const { data } = await db().from("records").select("data").eq("collection", "agenda").eq("id", id).maybeSingle();
  return (data as { data: Rec } | null)?.data ?? null;
}
export async function salvarAgendamento(a: Rec) { await db().from("records").update({ data: a }).eq("collection", "agenda").eq("id", a.id); }

export async function getSettings(): Promise<Settings> {
  const { data } = await db().from("records").select("data").eq("collection", "doc").eq("id", "settings").maybeSingle();
  return { ...defaultSettings, ...(((data as { data: { v?: Partial<Settings> } } | null)?.data.v) ?? {}) };
}
export const sinalDe = (valor: number, s: Settings) =>
  Math.round((s.sinalTipo === "percentual" ? (valor * s.sinalValor) / 100 : Math.min(s.sinalValor, valor)) * 100) / 100;

/** Data de expiração no formato que o Mercado Pago exige (com fuso). */
export const mpDate = (d: Date) => d.toISOString().replace("Z", "-00:00");

export async function mpGet(paymentId: string | number) {
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(paymentId))}`, { headers: { Authorization: `Bearer ${mpToken()}` }, cache: "no-store" });
  return r.ok ? ((await r.json()) as Record<string, unknown>) : null;
}

/** Confere no Mercado Pago (não confia no que veio do navegador) e marca o agendamento como pago. */
export async function confirmarPagamento(a: Rec): Promise<Rec> {
  if (a.pago !== "nao" || !a.mpId) return a;
  const p = await mpGet(String(a.mpId));
  if (!p || p.status !== "approved" || String(p.external_reference) !== a.id) return a;
  const pago = Number(p.transaction_amount);
  if (Math.abs(pago - Number(a.sinal)) > 0.01) return a; // valor diferente do esperado: não confirma
  const novo: Rec = { ...a, pago: Number(a.sinal) >= Number(a.valor) ? "total" : "sinal", expira: undefined, pagoEm: new Date().toISOString() };
  delete (novo as Record<string, unknown>).expira;
  if (a.status === "cancelado") novo.status = "agendado"; // pagou logo após expirar: mantém a reserva
  await salvarAgendamento(novo);
  avisarPagamentoConfirmado(novo as unknown as Agendamento); // WhatsApp: "pagamento confirmado" (1 vez; não bloqueia)
  return novo;
}

/** Valida a assinatura do webhook do Mercado Pago (header x-signature). */
export function assinaturaValida(req: Request, dataId: string): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET;
  const sig = req.headers.get("x-signature"); const rid = req.headers.get("x-request-id") ?? "";
  if (!secret || !sig) return false;
  const ts = /ts=([^,]+)/.exec(sig)?.[1], v1 = /v1=([^,]+)/.exec(sig)?.[1];
  if (!ts || !v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${rid};ts:${ts};`;
  const mac = createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(mac), b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
