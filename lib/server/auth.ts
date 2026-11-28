import "server-only";
import { createHmac, randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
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
export type Sess = { role: "admin" | "client"; name: string; phone?: string; exp: number };
const COOKIE = "laura_session";
const secretKey = () => { const s = process.env.SESSION_SECRET; if (!s || s.length < 32) throw new Error("SESSION_SECRET ausente ou curto (mín. 32 caracteres)."); return s; };
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (p: string) => createHmac("sha256", secretKey()).update(p).digest("base64url");

export function makeCookie(s: Omit<Sess, "exp">, days = 30): string {
  const payload = b64(JSON.stringify({ ...s, exp: Date.now() + days * 864e5 }));
  const flags = `Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
  return `${COOKIE}=${payload}.${mac(payload)}; ${flags}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

export function readSession(req: Request): Sess | null {
  const raw = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (!raw) return null;
  const [p, sig] = raw.split(".");
  if (!p || !sig) return null;
  const a = Buffer.from(mac(p)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const s = JSON.parse(Buffer.from(p, "base64url").toString()) as Sess; return s.exp > Date.now() ? s : null; } catch { return null; }
}
export const isAdmin = (s: Sess | null) => s?.role === "admin";

// Defesa extra contra CSRF: escritas só de requisições do próprio site.
export function sameOrigin(req: Request): boolean {
  const o = req.headers.get("origin");
  if (!o) return true; // chamadas sem Origin (ex.: webhooks) não carregam cookie de sessão
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return new URL(o).host === host; } catch { return false; }
}

// ---------- limite de tentativas de login ----------
export async function tooManyAttempts(keys: string[]): Promise<boolean> {
  const since = new Date(Date.now() - 15 * 60000).toISOString();
  for (const k of keys) {
    const { count } = await db().from("login_attempts").select("*", { count: "exact", head: true }).eq("chave", k).gte("quando", since);
    if ((count ?? 0) >= 8) return true;
  }
  return false;
}
export async function recordFailure(keys: string[]) { await db().from("login_attempts").insert(keys.map((chave) => ({ chave }))); }
export async function clearFailures(keys: string[]) { await db().from("login_attempts").delete().in("chave", keys); }
export const clientIp = (req: Request) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "ip?";

export const json = (body: unknown, init: ResponseInit & { cookie?: string } = {}) => {
  const h = new Headers(init.headers); if (init.cookie) h.append("Set-Cookie", init.cookie);
  h.set("Cache-Control", "no-store");
  return Response.json(body, { ...init, headers: h });
};
export const err = (msg: string, status = 400) => json({ erro: msg }, { status });
