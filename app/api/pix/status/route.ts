import { err, json, onlyDigits, sessaoAtual } from "@/lib/server/auth";
import { configured } from "@/lib/server/db";
import { confirmarPagamento, getAgendamento, mpToken } from "@/lib/server/pix";

export async function GET(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  const s = await sessaoAtual(req);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  let a = await getAgendamento(id);
  if (!s || !a || (s.role !== "admin" && onlyDigits(String(a.clienteWhats)) !== s.phone)) return err("Não encontrado.", 404);
  if (mpToken()) a = await confirmarPagamento(a);
  const expirou = a.pago === "nao" && (a.status === "cancelado" || (!!a.expira && Date.parse(String(a.expira)) < Date.now()));
  return json({ pago: a.pago !== "nao", expirou, status: a.status });
}
