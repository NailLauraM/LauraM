import "server-only";
import type { Variaveis } from "@/lib/lembretes";

// Camada de envio de WhatsApp. O resto do sistema só chama enviarWhatsApp(); trocar de provedor
// (Meta Cloud API, Z-API, Twilio...) é implementar um item em PROVEDORES, sem mexer nas regras.
// Segredos do provedor ficam SOMENTE em variáveis de ambiente da Vercel.
export type Envio = { telefone: string; texto: string; vars: Variaveis; ordem: (keyof Variaveis)[]; modelo: string; mensagemId: string; agendamentoId: string };
export type Resultado = { ok: true; id?: string } | { ok: false; erro: string };

// WhatsApp Cloud API oficial da Meta. Mensagem iniciada pelo negócio só pode ser um MODELO (template) aprovado,
// então o texto enviado é o do modelo; as variáveis {{1}}, {{2}}... entram na ordem em que aparecem no texto da mensagem.
// Variáveis de ambiente (Vercel): META_WA_TOKEN, META_WA_PHONE_NUMBER_ID e, opcionais, META_WA_LANG (pt_BR), META_WA_API_VERSION (v21.0).
async function enviarMeta(e: Envio): Promise<Resultado> {
  const token = process.env.META_WA_TOKEN, phoneId = process.env.META_WA_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { ok: false, erro: "META_WA_TOKEN / META_WA_PHONE_NUMBER_ID não configurados." };
  if (!e.modelo) return { ok: false, erro: "Mensagem sem nome de modelo da Meta." };
  const ver = process.env.META_WA_API_VERSION || "v21.0";
  const r = await fetch(`https://graph.facebook.com/${ver}/${encodeURIComponent(phoneId)}/messages`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: e.telefone.replace(/\D/g, ""), type: "template",
      template: { name: e.modelo, language: { code: process.env.META_WA_LANG || "pt_BR" },
        ...(e.ordem.length ? { components: [{ type: "body", parameters: e.ordem.map((k) => ({ type: "text", text: (e.vars[k] || "-").replace(/[\n\t]+/g, " ").slice(0, 200) })) }] } : {}) },
    }),
  });
  const j = (await r.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { message?: string; code?: number } };
  if (r.ok && j.messages?.[0]?.id) return { ok: true, id: j.messages[0].id };
  return { ok: false, erro: `Meta ${r.status}${j.error?.code ? ` (${j.error.code})` : ""}: ${j.error?.message ?? "erro desconhecido"}`.slice(0, 300) };
}

/** Status dos modelos na Meta (APPROVED, PENDING, REJECTED...), por nome. Precisa de META_WA_WABA_ID; sem ele devolve null. */
export async function statusModelos(): Promise<Record<string, string> | null> {
  const token = process.env.META_WA_TOKEN, waba = process.env.META_WA_WABA_ID;
  if (!token || !waba) return null;
  try {
    const r = await fetch(`https://graph.facebook.com/${process.env.META_WA_API_VERSION || "v21.0"}/${encodeURIComponent(waba)}/message_templates?fields=name,status&limit=200`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { data?: { name: string; status: string }[] };
    return Object.fromEntries((j.data ?? []).map((t) => [t.name, t.status]));
  } catch { return null; }
}

const PROVEDORES: Record<string, (e: Envio) => Promise<Resultado>> = {
  // Só para testar o fluxo completo sem enviar nada de verdade (nenhuma mensagem sai).
  meta: enviarMeta,
  simulacao: async (e) => { console.log(`[whatsapp:simulacao] ${e.telefone} (${e.mensagemId}) ${e.texto}`); return { ok: true, id: "sim-" + Date.now() }; },
};

/** Nome do provedor ativo (variável WHATSAPP_PROVIDER) ou null se nenhum está configurado. */
export const provedorAtivo = (): string | null => {
  const p = (process.env.WHATSAPP_PROVIDER ?? "").trim().toLowerCase();
  return p && PROVEDORES[p] ? p : null;
};

export async function enviarWhatsApp(e: Envio): Promise<Resultado> {
  const p = provedorAtivo();
  if (!p) return { ok: false, erro: "Nenhum provedor de WhatsApp configurado." };
  try { return await PROVEDORES[p](e); } catch (x) { return { ok: false, erro: x instanceof Error ? x.message.slice(0, 300) : "Erro ao enviar." }; }
}
