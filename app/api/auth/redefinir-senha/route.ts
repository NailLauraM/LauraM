import { clientIp, clearFailures, err, hashSecret, json, recordFailure, sameOrigin, tooManyAttempts } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { consumirToken, senhaValida } from "@/lib/server/reset";

const INVALIDO = "Link inválido ou expirado. Peça um novo em “Esqueci minha senha”.";

export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  let b: { token?: string; senha?: string };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const ipKey = `reset-use:${clientIp(req)}`;
  if (await tooManyAttempts([ipKey])) return err("Muitas tentativas. Aguarde 15 minutos.", 429);
  const senha = String(b.senha ?? "").normalize("NFKC").trim();
  const ruim = senhaValida(senha);
  if (ruim) return err(ruim); // valida antes de gastar o token
  const conta = await consumirToken(String(b.token ?? ""));
  if (!conta) { await recordFailure([ipKey]); return err(INVALIDO, 400); }

  const hash = await hashSecret(senha);
  if (conta.kind === "admin") {
    const { error } = await db().from("admin_auth").upsert({ id: true, hash, updated_at: new Date().toISOString() });
    if (error) return err("Não foi possível salvar a senha. Peça um novo link.", 500);
    await clearFailures(["login-total:admin"]);
  } else {
    const { data, error } = await db().from("records").update({ secret: hash }).eq("collection", "clientes").eq("id", conta.ref).select("data");
    if (error || !data?.length) return err("Não foi possível salvar a senha. Peça um novo link.", 500);
    await clearFailures([`login-total:${String((data[0] as { data: { whatsapp: string } }).data.whatsapp).replace(/\D/g, "")}`]);
  }
  // invalida qualquer outro link ainda aberto desta conta
  await db().from("password_resets").delete().eq("kind", conta.kind).eq("ref", conta.ref).is("used_at", null);
  return json({ ok: true });
}
