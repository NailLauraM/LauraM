import { clearFailures, clientIp, err, json, makeCookie, normalizeBirth, onlyDigits, recordFailure, sameOrigin, tooManyAttempts, verifySecret, versaoAdmin } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";

const clean = (v: unknown) => String(v ?? "").normalize("NFKC").replace(/[​-‍﻿]/g, "").trim();

/** Nome sem acento, maiúsculas e espaços repetidos. */
const fold = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Celular só com dígitos, sem o 55 do país. */
const canonFone = (v: string) => { const d = onlyDigits(v); return (d.length === 12 || d.length === 13) && d.startsWith("55") ? d.slice(2) : d; };

export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  let b: { id?: string; password?: string };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const id = clean(b.id), pw = clean(b.password);
  if (!id || !pw || id.length > 80 || pw.length > 80) return err("Usuário ou senha incorretos.", 401);
  const isLaura = id.toLowerCase() === "laura"; // "Laura" tenta primeiro a senha da administradora; se não for, vale como nome de cliente
  const phone = onlyDigits(id);
  // usuário = nome do cadastro (letras); usuário numérico = celular (forma antiga)
  const porNome = !/^[\d\s()+.-]*$/.test(id);
  const nomeKey = fold(id);
  const ip = clientIp(req);
  // O bloqueio é por nome + IP (e por IP): errar a senha não bloqueia as outras pessoas com o mesmo nome.
  // Um teto bem mais alto por nome, somando todos os IPs, trava ataque espalhado sem prender as clientes.
  const alvo = isLaura ? "admin" : porNome ? "n:" + nomeKey : phone;
  const keys = [`login:${alvo}:${ip}`, `ip:${ip}`, `login-total:${alvo}`];
  if ((await tooManyAttempts(keys.slice(0, 2))) || (await tooManyAttempts([keys[2]], 60))) return err("Muitas tentativas. Aguarde 15 minutos e tente de novo.", 429);

  if (isLaura) {
    const { data } = await db().from("admin_auth").select("hash").eq("id", true).maybeSingle();
    if (data && (await verifySecret(pw, (data as { hash: string }).hash))) {
      await clearFailures([keys[0]]);
      return json({ session: { role: "admin", name: "Laura" } }, { cookie: makeCookie({ role: "admin", name: "Laura", v: (await versaoAdmin()) ?? undefined }, 7) });
    }
    if (!data && !porNome) return err("A senha da administradora ainda não foi definida. Use a página /admin/configurar.", 409);
  }

  if (porNome) {
    const senhaFone = canonFone(pw);
    const { data: rows } = await db().from("records").select("data, secret, perfil").eq("collection", "clientes");
    const cands = ((rows ?? []) as Row[]).filter((r) => { const n = fold(String(r.data.nome ?? "")); return n === nomeKey || n.split(" ")[0] === nomeKey; });
    // 1º a checagem barata (senha = celular, só para cliente; administradora exige a senha própria); 2º as senhas com hash
    let row: Row | undefined = cands.find((r) => r.perfil !== "admin" && senhaFone.length >= 10 && canonFone(String(r.data.whatsapp ?? "")) === senhaFone);
    for (const r of row ? [] : cands.slice(0, 20)) {
      if ((await verifySecret(pw, r.secret)) || (normalizeBirth(pw) !== pw && (await verifySecret(normalizeBirth(pw), r.secret)))) { row = r; break; }
    }
    if (!row) { await recordFailure(keys); return err("Usuário ou senha incorretos.", 401); }
    await clearFailures([keys[0]]);
    return sessao(row, canonFone(String(row.data.whatsapp ?? "")));
  }

  if (phone.length < 10) { await recordFailure(keys); return err("Usuário ou senha incorretos.", 401); }
  const { data: rows } = await db().from("records").select("data, secret, perfil").eq("collection", "clientes");
  const row = ((rows ?? []) as { data: Record<string, string>; secret: string | null; perfil: string }[]).find((r) => onlyDigits(r.data.whatsapp) === phone);
  // senha nova (criada pela recuperação) é conferida como digitada; a antiga é a data de nascimento
  const ok = (await verifySecret(pw, row?.secret)) || (normalizeBirth(pw) !== pw && (await verifySecret(normalizeBirth(pw), row?.secret)));
  if (!row || !ok) { await recordFailure(keys); return err("Usuário ou senha incorretos.", 401); }
  await clearFailures([keys[0]]);
  return sessao(row, phone);
}

type Row = { data: Record<string, string>; secret: string | null; perfil: string };
function sessao(row: Row, phone: string) {
  const name = String(row.data.nome).split(" ")[0];
  const role = row.perfil === "admin" ? "admin" : "client";
  const foto = typeof row.data.foto === "string" ? row.data.foto : undefined;
  return json({ session: { role, name, phone, foto, cadastro: true } }, { cookie: makeCookie({ role, name, phone }, role === "admin" ? 7 : 30) });
}
