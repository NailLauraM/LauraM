import { err, isAdmin, json, onlyDigits, sameOrigin, sessaoAtual } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";

// Muda o perfil de um cadastro (cliente <-> admin). Somente administrador; ninguém altera o próprio perfil.
export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  const s = await sessaoAtual(req);
  if (!isAdmin(s)) return err("Acesso negado.", 403);
  let b: { id?: string; perfil?: string };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const id = String(b.id ?? "");
  if (!id || id.length > 80 || (b.perfil !== "admin" && b.perfil !== "cliente")) return err("Dados inválidos.");
  const { data: alvo } = await db().from("records").select("data, perfil").eq("collection", "clientes").eq("id", id).maybeSingle();
  if (!alvo) return err("Cadastro não encontrado.", 404);
  const a = alvo as { data: { whatsapp?: string }; perfil: string };
  if (s?.phone && onlyDigits(String(a.data.whatsapp ?? "")) === s.phone) return err("Você não pode alterar o seu próprio perfil.", 403);
  if (a.perfil === b.perfil) return json({ ok: true, perfil: a.perfil });
  const { error } = await db().from("records").update({ perfil: b.perfil }).eq("collection", "clientes").eq("id", id);
  if (error) return err("Não foi possível alterar o perfil.", 500);
  return json({ ok: true, perfil: b.perfil });
}
