import "server-only";
import { onlyDigits, normalizeBirth, hashSecret } from "./auth";
import { db } from "./db";

const isoDate = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Valida e normaliza um cadastro. Retorna o registro limpo ou a mensagem de erro. */
export function validarCliente(raw: Record<string, unknown>): { ok: true; data: Record<string, unknown> } | { ok: false; erro: string } {
  const nome = str(raw.nome, 120);
  const whatsapp = onlyDigits(String(raw.whatsapp ?? ""));
  const email = str(raw.email, 160).toLowerCase();
  const nascimento = str(raw.nascimento, 10);
  if (nome.length < 2) return { ok: false, erro: "Informe o nome completo." };
  if (whatsapp.length < 10 || whatsapp.length > 13) return { ok: false, erro: "Informe um WhatsApp válido com DDD." };
  // e-mail e nascimento são opcionais (cliente que agenda só com nome e celular preenche depois); se vierem, precisam ser válidos
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return { ok: false, erro: "Informe um e-mail válido." };
  if (nascimento && (!isoDate(nascimento) || nascimento < "1900-01-01" || nascimento > new Date().toISOString().slice(0, 10))) return { ok: false, erro: "Informe uma data de nascimento válida." };
  // Campos opcionais: copiados com limite de tamanho; nada de campos de controle vindos do navegador.
  // perfil/foto/id/criadoPor são controlados só pelo servidor (nunca aceitos do formulário).
  const rest: Record<string, unknown> = { ...raw };
  for (const k of ["senhaHash", "secret", "perfil", "foto", "criadoPor", "role", "selosAjuste"]) delete rest[k];
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rest)) {
    if (typeof v === "string") data[k] = v.slice(0, 500);
    else if (typeof v === "boolean" || typeof v === "number") data[k] = v;
    else if (v && typeof v === "object" && JSON.stringify(v).length < 4000) data[k] = v;
  }
  Object.assign(data, { nome, whatsapp: raw.whatsapp ? String(raw.whatsapp).slice(0, 20) : whatsapp, email, nascimento });
  return { ok: true, data };
}

/** Senha do cliente = data de nascimento (conforme combinado); guardada só como hash. */
export const senhaDoCliente = (nascimento: string) => hashSecret(normalizeBirth(nascimento));

export const normalizarEmail = (e: unknown) => String(e ?? "").trim().toLowerCase();
/** Telefone canônico: só dígitos, sem o 55 do Brasil (+55 85 99999-9999 = 85999999999). */
export const normalizarTelefone = (t: unknown) => { const d = onlyDigits(String(t ?? "")); return (d.length === 12 || d.length === 13) && d.startsWith("55") ? d.slice(2) : d; };
/** Instagram canônico: minúsculas, sem @, sem espaços. */
export const normalizarInstagram = (i: unknown) => String(i ?? "").trim().replace(/^@/, "").toLowerCase();

export type CampoUnico = "email" | "whatsapp" | "instagram";
export const MSG_DUPLICADO: Record<CampoUnico, string> = {
  email: "Este e-mail já está cadastrado. Entre na sua conta ou recupere a senha.",
  whatsapp: "Este WhatsApp já está cadastrado. Entre com seu celular e data de nascimento.",
  instagram: "Este Instagram já está cadastrado em outra conta.",
};
export const MSG_EMAIL_DUPLICADO = MSG_DUPLICADO.email;

/** Qual dado já pertence a OUTRO cadastro (`exceto` = id do próprio cadastro em edição)? null = tudo livre. */
export async function campoEmUso(d: { email?: unknown; whatsapp?: unknown; instagram?: unknown }, exceto?: string): Promise<CampoUnico | null> {
  const e = normalizarEmail(d.email), t = normalizarTelefone(d.whatsapp), ig = normalizarInstagram(d.instagram);
  if (!e && !t && !ig) return null;
  const { data } = await db().from("records").select("id, data").eq("collection", "clientes");
  for (const r of (data as { id: string; data: Record<string, unknown> }[] | null) ?? []) {
    if (r.id === exceto) continue;
    if (e && normalizarEmail(r.data.email) === e) return "email";
    if (t && normalizarTelefone(r.data.whatsapp) === t) return "whatsapp";
    if (ig && normalizarInstagram(r.data.instagram) === ig) return "instagram";
  }
  return null;
}

/** Qual restrição única do banco foi violada (23505). */
export const campoDuplicado = (error: { code?: string; message?: string } | null): CampoUnico | null =>
  error?.code === "23505" ? (/email/i.test(error.message ?? "") ? "email" : /insta/i.test(error.message ?? "") ? "instagram" : "whatsapp") : null;
