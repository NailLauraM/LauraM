import { clientePorFone, json, onlyDigits, sessaoAtual } from "@/lib/server/auth";
import { configured } from "@/lib/server/db";

export async function GET(req: Request) {
  const cookie = req.headers.get("cookie"); void cookie; // lê a requisição: rota sempre dinâmica
  if (!configured()) return json({ session: null, disponivel: false });
  const s = await sessaoAtual(req); // confere perfil no banco: promoção/rebaixamento vale na hora
  if (!s) return json({ session: null, disponivel: true });
  const row = s.phone ? await clientePorFone(onlyDigits(s.phone)) : null;
  const foto = typeof row?.data.foto === "string" ? row.data.foto : undefined;
  return json({ session: { role: s.role, name: s.name, phone: s.phone, foto, cadastro: !!row }, disponivel: true });
}
