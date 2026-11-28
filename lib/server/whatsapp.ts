import "server-only";
import type { Variaveis } from "@/lib/lembretes";

// Camada de envio de WhatsApp. O resto do sistema só chama enviarWhatsApp(); trocar de provedor
// (Meta Cloud API, Z-API, Twilio...) é implementar um item em PROVEDORES, sem mexer nas regras.
// Segredos do provedor ficam SOMENTE em variáveis de ambiente da Vercel.
export type Envio = { telefone: string; texto: string; vars: Variaveis; tipo: "24h" | "3h"; agendamentoId: string };
export type Resultado = { ok: true; id?: string } | { ok: false; erro: string };

// WhatsApp Cloud API oficial da Meta. Mensagem iniciada pelo negócio só pode ser um MODELO (template) aprovado,
// então o texto enviado é o do modelo; as variáveis {{1}}, {{2}}... entram na ordem abaixo.
// Variáveis de ambiente (Vercel): META_WA_TOKEN, META_WA_PHONE_NUMBER_ID e, opcionais,
// META_WA_TEMPLATE_24H (padrão lembrete_1_dia), META_WA_TEMPLATE_3H (padrão lembrete_3_horas), META_WA_LANG (pt_BR), META_WA_API_VERSION (v21.0).
const ORDEM: Record<Envio["tipo"], (keyof Variaveis)[]> = { "24h": ["nome", "data", "hora", "servico"], "3h": ["nome", "hora", "servico"] };
async function enviarMeta(e: Envio): Promise<Resultado> {
  const token = process.env.META_WA_TOKEN, phoneId = process.env.META_WA_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { ok: false, erro: "META_WA_TOKEN / META_WA_PHONE_NUMBER_ID não configurados." };
  const modelo = e.tipo === "24h" ? (process.env.META_WA_TEMPLATE_24H || "lembrete_1_dia") : (process.env.META_WA_TEMPLATE_3H || "lembrete_3_horas");
  const ver = process.env.META_WA_API_VERSION || "v21.0";
  const r = await fetch(`https://graph.facebook.com/${ver}/${encodeURIComponent(phoneId)}/messages`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: e.telefone.replace(/\D/g, ""), type: "template",
      template: { name: modelo, language: { code: process.env.META_WA_LANG || "pt_BR" },
        components: [{ type: "body", parameters: ORDEM[e.tipo].map((k) => ({ type: "text", text: (e.vars[k] || "-").replace(/[\n\t]+/g, " ").slice(0, 200) })) }] },
    }),
  });
  const j = (await r.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { message?: string; code?: number } };
  if (r.ok && j.messages?.[0]?.id) return { ok: true, id: j.messages[0].id };
  return { ok: false, erro: `Meta ${r.status}${j.error?.code ? ` (${j.error.code})` : ""}: ${j.error?.message ?? "erro desconhecido"}`.slice(0, 300) };
}

const PROVEDORES: Record<string, (e: Envio) => Promise<Resultado>> = {
  // Só para testar o fluxo completo sem enviar nada de verdade (nenhuma mensagem sai).
  meta: enviarMeta,
  simulacao: async (e) => { console.log(`[whatsapp:simulacao] ${e.telefone} (${e.tipo}) ${e.texto}`); return { ok: true, id: "sim-" + Date.now() }; },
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
