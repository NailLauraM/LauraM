import { timingSafeEqual } from "node:crypto";
import { clientIp, err, hashSecret, json, recordFailure, sameOrigin, tooManyAttempts } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";

// Primeiro acesso: define a senha da administradora. Só funciona enquanto NÃO existe senha
// e exige o código de configuração (variável ADMIN_SETUP_CODE, que só o dono do projeto vê).
export async function GET() {
  if (!configured()) return json({ definida: false, disponivel: false });
  const { data } = await db().from("admin_auth").select("id").eq("id", true).maybeSingle();
  return json({ definida: !!data, disponivel: true });
}

export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  const setup = process.env.ADMIN_SETUP_CODE;
  if (!setup || setup.length < 12) return err("Código de configuração não definido no servidor.", 503);
  let b: { codigo?: string; senha?: string };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const key = `setup:${clientIp(req)}`;
  if (await tooManyAttempts([key])) return err("Muitas tentativas. Aguarde 15 minutos.", 429);
  const a = Buffer.from(String(b.codigo ?? "")), c = Buffer.from(setup);
  if (a.length !== c.length || !timingSafeEqual(a, c)) { await recordFailure([key]); return err("Código de configuração incorreto.", 401); }
  const senha = String(b.senha ?? "");
  if (senha.length < 10 || !/[a-z]/.test(senha) || !/[A-Z]/.test(senha) || !/\d/.test(senha) || /^laura2104\.?$/i.test(senha)) {
    return err("Use uma senha forte: mínimo 10 caracteres, com maiúscula, minúscula e número.");
  }
  const { data: ex } = await db().from("admin_auth").select("id").eq("id", true).maybeSingle();
  if (ex) return err("A senha já foi definida. Para trocar, entre no painel.", 409);
  const { error } = await db().from("admin_auth").insert({ id: true, hash: await hashSecret(senha) });
  if (error) return err("Não foi possível salvar a senha.", 500);
  return json({ ok: true });
}
