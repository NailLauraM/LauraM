import "server-only";
import { createHash, createHmac, randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "./db";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const onlyDigits = (v: string) => String(v ?? "").replace(/\D/g, "");
/** A senha do cliente é a data de nascimento (ddmmaaaa). Aceita dd/mm/aaaa, ddmmaaaa ou aaaa-mm-dd. */
export function normalizeBirth(v: string): string {
  const iso = String(v ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[3]}${iso[2]}${iso[1]}`;
  return onlyDigits(v);
}

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await scrypt(secret, salt, 32);
  return `scrypt$${salt.toString("hex")}$${h.toString("hex")}`;
}
export async function verifySecret(secret: string, stored: string | null | undefined): Promise<boolean> {
  const parts = (stored ?? "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") { await scrypt(secret, Buffer.alloc(16), 32); return false; } // gasta o mesmo tempo
  const h = await scrypt(secret, Buffer.from(parts[1], "hex"), 32);
  const want = Buffer.from(parts[2], "hex");
  return h.length === want.length && timingSafeEqual(h, want);
}

// ---------- sessão (cookie assinado, httpOnly) ----------
export type Sess = { role: "admin" | "client"; name: string; phone?: string; /** versão da senha da administradora principal: trocar a senha derruba as sessões antigas */ v?: string; exp: number };
const COOKIE = "laura_session";
const secretKey = () => { const s = process.env.SESSION_SECRET; if (!s || s.length < 32) throw new Error("SESSION_SECRET ausente ou curto (mín. 32 caracteres)."); return s; };
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (p: string) => createHmac("sha256", secretKey()).update(p).digest("base64url");

export function makeCookie(s: Omit<Sess, "exp">, days = 30): string {
  const payload = b64(JSON.stringify({ ...s, exp: Date.now() + days * 864e5 }));
  const flags = `Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
  return `${COOKIE}=${payload}.${mac(payload)}; ${flags}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export function readSession(req: Pick<Request, "headers">): Sess | null {
  const raw = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (!raw) return null;
  const [p, sig] = raw.split(".");
  if (!p || !sig) return null;
  const a = Buffer.from(mac(p)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const s = JSON.parse(Buffer.from(p, "base64url").toString()) as Sess; return s.exp > Date.now() ? s : null; } catch { return null; }
}
export const isAdmin = (s: Sess | null) => s?.role === "admin";

export type ClienteRow = { id: string; data: Record<string, unknown>; secret: string | null; perfil: "cliente" | "admin" };
/** Busca o cadastro pelo celular (só dígitos). Usa a função SQL (índice); se a migração ainda não foi aplicada, cai na busca antiga. */
export async function clientePorFone(phone: string): Promise<ClienteRow | null> {
  if (!phone) return null;
  const canon = (v: string) => { const d = onlyDigits(v); return (d.length === 12 || d.length === 13) && d.startsWith("55") ? d.slice(2) : d; }; // +55 85 9... = 85 9...
  const alvo = canon(phone);
  if (!alvo) return null;
  const rpc = await db().rpc("cliente_por_fone", { p: alvo });
  if (!rpc.error) return ((rpc.data ?? []) as ClienteRow[])[0] ?? null;
  const { data } = await db().from("records").select("id, data, secret, perfil").eq("collection", "clientes");
  return ((data ?? []) as ClienteRow[]).find((r) => canon(String(r.data.whatsapp ?? "")) === alvo) ?? null;
}

/**
 * Sessão confiável: além de conferir a assinatura do cookie, confirma no banco que o cadastro existe
 * e qual é o perfil AGORA. Assim, promover ou rebaixar alguém vale na hora, e um cookie antigo
 * nunca mantém poder de administrador. A administradora principal (Laura) não tem cadastro de cliente.
 */
/** Impressão curta do hash atual da senha da administradora (muda quando a senha muda). */
export async function versaoAdmin(): Promise<string | null> {
  const { data } = await db().from("admin_auth").select("hash").eq("id", true).maybeSingle();
  const h = (data as { hash?: string } | null)?.hash;
  return h ? createHash("sha256").update(h).digest("hex").slice(0, 16) : null;
}

export async function sessaoAtual(req: Pick<Request, "headers">): Promise<Sess | null> {
  const s = readSession(req);
  if (!s) return null;
  if (s.role === "admin" && !s.phone) return s.v && s.v === (await versaoAdmin()) ? s : null;
  if (!s.phone) return null;
  const row = await clientePorFone(s.phone);
  if (!row) return null;
  return { ...s, role: row.perfil === "admin" ? "admin" : "client", name: String(row.data.nome ?? s.name).split(" ")[0] };
}

// Defesa extra contra CSRF: escritas só de requisições do próprio site.
export function sameOrigin(req: Request): boolean {
  const o = req.headers.get("origin");
  if (!o) return true; // chamadas sem Origin (ex.: webhooks) não carregam cookie de sessão
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return new URL(o).host === host; } catch { return false; }
}

// ---------- limite de tentativas de login ----------
export async function tooManyAttempts(keys: string[], limite = 8): Promise<boolean> {
  const since = new Date(Date.now() - 15 * 60000).toISOString();
  for (const k of keys) {
    const { count } = await db().from("login_attempts").select("*", { count: "exact", head: true }).eq("chave", k).gte("quando", since);
    if ((count ?? 0) >= limite) return true;
  }
  return false;
}
export async function recordFailure(keys: string[]) { await db().from("login_attempts").insert(keys.map((chave) => ({ chave }))); }
export async function clearFailures(keys: string[]) { await db().from("login_attempts").delete().in("chave", keys); }
/**
 * IP de quem chamou. Atrás de proxy (nginx/Vercel) NÃO se pode confiar no primeiro valor de X-Forwarded-For:
 * quem faz a requisição escolhe esse valor. Usa X-Real-IP (que o nginx define como o IP real da conexão)
 * e, na falta dele, o ÚLTIMO valor de X-Forwarded-For (o que o proxy confiável acrescentou).
 */
export const clientIp = (req: Request) => {
  const real = (req.headers.get("x-real-ip") ?? "").trim();
  if (real) return real.slice(0, 64);
  const xff = (req.headers.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return (xff[xff.length - 1] ?? "ip?").slice(0, 64);
};

/** Recusa corpos grandes antes de ler (Content-Length). `max` em bytes. */
export const corpoGrande = (req: Request, max: number) => Number(req.headers.get("content-length") ?? 0) > max;

export const json = (body: unknown, init: ResponseInit & { cookie?: string } = {}) => {
  const h = new Headers(init.headers); if (init.cookie) h.append("Set-Cookie", init.cookie);
  h.set("Cache-Control", "no-store");
  return Response.json(body, { ...init, headers: h });
};
export const err = (msg: string, status = 400) => json({ erro: msg }, { status });
