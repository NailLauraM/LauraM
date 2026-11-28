import { clientePorFone, json, onlyDigits, sessaoAtual } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";

export async function GET(req: Request) {
  const cookie = req.headers.get("cookie"); void cookie; // lê a requisição: rota sempre dinâmica
  if (!configured()) return json({ session: null, disponivel: false });
  const s = await sessaoAtual(req); // confere perfil no banco: promoção/rebaixamento vale na hora
  if (!s) return json({ session: null, disponivel: true });
  const row = s.phone ? await clientePorFone(onlyDigits(s.phone)) : null;
  let foto = typeof row?.data.foto === "string" ? row.data.foto : undefined;
  if (!s.phone && s.role === "admin") {
    const { data } = await db().from("records").select("data").eq("collection", "doc").eq("id", "perfil-admin").maybeSingle();
    const f = (data as { data?: { foto?: string } } | null)?.data?.foto; if (typeof f === "string") foto = f;
  }
  return json({ session: { role: s.role, name: s.name, phone: s.phone, foto, cadastro: !!row }, disponivel: true });
}
