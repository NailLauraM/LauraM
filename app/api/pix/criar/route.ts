import { err, json, onlyDigits, sessaoAtual, sameOrigin } from "@/lib/server/auth";
import { configured } from "@/lib/server/db";
import { getAgendamento, getSettings, mpDate, mpToken, salvarAgendamento, simulacaoLigada, sinalDe } from "@/lib/server/pix";
import { listar } from "@/lib/server/records";

export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  const s = await sessaoAtual(req);
  if (!s) return err("Faça login.", 401);
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  const a = id ? await getAgendamento(String(id)) : null;
  if (!a || (s.role !== "admin" && onlyDigits(String(a.clienteWhats)) !== s.phone)) return err("Agendamento não encontrado.", 404);
  if (a.pago !== "nao") return json({ pago: true });
  if (a.status === "cancelado" || (a.expira && Date.parse(String(a.expira)) < Date.now())) return err("O prazo desta reserva terminou.", 410);

  const settings = await getSettings();
  const sinal = sinalDe(Number(a.valor), settings);
  const base = { id: a.id, valor: Number(a.valor), sinal, expira: a.expira, textoQr: settings.textoQr, pixContingencia: settings.pixContingencia };

  if (!mpToken()) {
    if (!simulacaoLigada()) return json({ ...base, indisponivel: true });
    return json({ ...base, simulado: true, copiaECola: `SIMULACAO-PIX-NAO-PAGAVEL|${a.id}|${sinal.toFixed(2)}` });
  }
  if (a.pixCopia) return json({ ...base, copiaECola: a.pixCopia, qrBase64: a.pixQr });

  const cli = (await listar("clientes")).find((c) => onlyDigits(String(c.whatsapp)) === s.phone);
  const r = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: { Authorization: `Bearer ${mpToken()}`, "Content-Type": "application/json", "X-Idempotency-Key": `laura-${a.id}` },
    body: JSON.stringify({
      transaction_amount: sinal, description: `Sinal - ${a.servicoName ?? a.servicoNome}`, payment_method_id: "pix",
      payer: { email: String(cli?.email ?? "cliente@exemplo.com") }, external_reference: a.id,
      date_of_expiration: mpDate(new Date(String(a.expira))),
      notification_url: process.env.SITE_URL ? `${process.env.SITE_URL}/api/pix/webhook` : undefined,
      statement_descriptor: settings.descricaoFatura.slice(0, 22),
    }),
  });
  const p = (await r.json().catch(() => ({}))) as { id?: number; point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } } };
  const td = p.point_of_interaction?.transaction_data;
  if (!r.ok || !td?.qr_code) return err("Não foi possível gerar o Pix agora. Fale com o Studio pelo WhatsApp.", 502);
  await salvarAgendamento({ ...a, mpId: p.id, sinal, pixCopia: td.qr_code, pixQr: td.qr_code_base64 });
  return json({ ...base, copiaECola: td.qr_code, qrBase64: td.qr_code_base64 });
}
