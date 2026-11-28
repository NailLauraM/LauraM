import "server-only";

// Camada de envio de WhatsApp. O resto do sistema só chama enviarWhatsApp(); trocar de provedor
// (Meta Cloud API, Z-API, Twilio...) é implementar um item em PROVEDORES, sem mexer nas regras.
// Segredos do provedor ficam SOMENTE em variáveis de ambiente da Vercel.
export type Envio = { telefone: string; texto: string; tipo: "24h" | "3h"; agendamentoId: string };
export type Resultado = { ok: true; id?: string } | { ok: false; erro: string };

const PROVEDORES: Record<string, (e: Envio) => Promise<Resultado>> = {
  // Só para testar o fluxo completo sem enviar nada de verdade (nenhuma mensagem sai).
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
