import { json, readSession } from "@/lib/server/auth";
import { configured } from "@/lib/server/db";

export async function GET(req: Request) {
  const cookie = req.headers.get("cookie"); void cookie; // lê a requisição: rota sempre dinâmica
  if (!configured()) return json({ session: null, disponivel: false });
  const s = readSession(req);
  return json({ session: s ? { role: s.role, name: s.name, phone: s.phone } : null, disponivel: true });
}
