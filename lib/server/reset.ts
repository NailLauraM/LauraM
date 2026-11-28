import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";

export const RESET_TTL_MIN = 60;
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const normEmail = (v: unknown) => String(v ?? "").normalize("NFKC").trim().toLowerCase();
export const validEmail = (e: string) => e.length <= 160 && /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(e);

/** URL pública do site (nunca confiar no cabeçalho Host para montar o link do e-mail). */
export function siteUrl(): string | null {
  const u = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.NODE_ENV !== "production" ? "http://localhost:3000" : "");
  return u ? u.replace(/\/+$/, "") : null;
}

/** Cria um token novo (invalida os anteriores da mesma conta) e devolve o valor em claro, só para o e-mail. */
export async function criarToken(kind: "client" | "admin", ref: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db().from("password_resets").delete().eq("kind", kind).eq("ref", ref).is("used_at", null);
  const { error } = await db().from("password_resets").insert({ token_hash: sha256(token), kind, ref, expires_at: new Date(Date.now() + RESET_TTL_MIN * 60000).toISOString() });
  if (error) throw new Error("token");
  return token;
}

/** Usa o token (uma única vez). Retorna a conta ou null se inválido/expirado/já usado. */
export async function consumirToken(token: string): Promise<{ kind: "client" | "admin"; ref: string } | null> {
  if (!/^[A-Za-z0-9_-]{30,80}$/.test(token)) return null;
  const { data, error } = await db().rpc("consume_password_reset", { p_hash: sha256(token) });
  const row = (data as { kind: "client" | "admin"; ref: string }[] | null)?.[0];
  return error || !row ? null : row;
}

/** Regra de senha nova (clientes e administradora). */
export function senhaValida(s: string): string | null {
  if (s.length < 8 || s.length > 80) return "Use uma senha de 8 a 80 caracteres.";
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return "A senha precisa ter letras e números.";
  return null;
}
