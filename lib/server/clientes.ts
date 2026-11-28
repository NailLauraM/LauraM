import "server-only";
import { onlyDigits, normalizeBirth, hashSecret } from "./auth";

const isoDate = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Valida e normaliza um cadastro. Retorna o registro limpo ou a mensagem de erro. */
export function validarCliente(raw: Record<string, unknown>): { ok: true; data: Record<string, unknown> } | { ok: false; erro: string } {
  const nome = str(raw.nome, 120);
  const whatsapp = onlyDigits(String(raw.whatsapp ?? ""));
  const email = str(raw.email, 160);
  const nascimento = str(raw.nascimento, 10);
  if (nome.length < 3) return { ok: false, erro: "Informe o nome completo." };
  if (whatsapp.length < 10 || whatsapp.length > 13) return { ok: false, erro: "Informe um WhatsApp válido com DDD." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return { ok: false, erro: "Informe um e-mail válido." };
  if (!isoDate(nascimento) || nascimento < "1900-01-01" || nascimento > new Date().toISOString().slice(0, 10)) return { ok: false, erro: "Informe uma data de nascimento válida." };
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
