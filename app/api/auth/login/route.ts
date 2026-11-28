import { clearFailures, clientIp, err, json, makeCookie, normalizeBirth, onlyDigits, recordFailure, sameOrigin, tooManyAttempts, verifySecret } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";

const clean = (v: unknown) => String(v ?? "").normalize("NFKC").replace(/[​-‍﻿]/g, "").trim();

export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  let b: { id?: string; password?: string };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const id = clean(b.id), pw = clean(b.password);
  if (!id || !pw || id.length > 80 || pw.length > 80) return err("Usuário ou senha incorretos.", 401);
  const isAdminLogin = id.toLowerCase() === "laura";
  const phone = onlyDigits(id);
  const keys = [`login:${isAdminLogin ? "admin" : phone}`, `ip:${clientIp(req)}`];
  if (await tooManyAttempts(keys)) return err("Muitas tentativas. Aguarde 15 minutos e tente de novo.", 429);

  if (isAdminLogin) {
    const { data } = await db().from("admin_auth").select("hash").eq("id", true).maybeSingle();
    if (!data) return err("A senha da administradora ainda não foi definida. Use a página /admin/configurar.", 409);
    if (!(await verifySecret(pw, (data as { hash: string }).hash))) { await recordFailure(keys); return err("Usuário ou senha incorretos.", 401); }
    await clearFailures([keys[0]]);
    return json({ session: { role: "admin", name: "Laura" } }, { cookie: makeCookie({ role: "admin", name: "Laura" }, 7) });
  }

  if (phone.length < 10) { await recordFailure(keys); return err("Usuário ou senha incorretos.", 401); }
  const { data: rows } = await db().from("records").select("data, secret, perfil").eq("collection", "clientes");
  const row = ((rows ?? []) as { data: Record<string, string>; secret: string | null; perfil: string }[]).find((r) => onlyDigits(r.data.whatsapp) === phone);
  // senha nova (criada pela recuperação) é conferida como digitada; a antiga é a data de nascimento
  const ok = (await verifySecret(pw, row?.secret)) || (normalizeBirth(pw) !== pw && (await verifySecret(normalizeBirth(pw), row?.secret)));
  if (!row || !ok) { await recordFailure(keys); return err("Usuário ou senha incorretos.", 401); }
  await clearFailures([keys[0]]);
  const name = String(row.data.nome).split(" ")[0];
  const role = row.perfil === "admin" ? "admin" : "client";
  const foto = typeof row.data.foto === "string" ? row.data.foto : undefined;
  return json({ session: { role, name, phone, foto, cadastro: true } }, { cookie: makeCookie({ role, name, phone }, role === "admin" ? 7 : 30) });
}
