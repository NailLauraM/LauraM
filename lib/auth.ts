// Autenticação real: o servidor confere a senha (hash scrypt) e entrega um cookie httpOnly assinado.
// O navegador só guarda uma cópia do nome/papel para montar a tela; a segurança fica no servidor.

export type Session = { role: "admin" | "client"; name: string; phone?: string; foto?: string; cadastro?: boolean };
export type Client = Record<string, unknown> & { id: string; nome: string; whatsapp: string; criadoEm: string };

export const SESSION_EVENT = "laura:session-change";
export const onlyDigits = (v: string) => v.replace(/\D/g, "");

let current: Session | null | undefined; // undefined = ainda carregando
let started = false;
const emit = () => window.dispatchEvent(new Event(SESSION_EVENT));

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })
    .then((r) => r.json()).then((j) => { current = j.session ?? null; })
    .catch(() => { current = null; })
    .finally(emit);
}

export function getSession(): Session | null | undefined {
  start();
  return current;
}
/** Atualiza a cópia local da sessão (o cookie é definido pelo servidor). Com null, encerra a sessão no servidor. */
export function setSession(s: Session | null) {
  current = s;
  if (!s) void fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  emit();
}

/** Encerra a sessão: ESPERA o servidor apagar o cookie antes de sair da página (senão o navegador cancela o pedido). */
export async function logout(): Promise<void> {
  try { await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", cache: "no-store" }); } catch { /* segue mesmo assim */ }
  current = null; started = true;
  window.location.replace("/");
}

export async function login(identifier: string, password: string): Promise<Session | { erro: string }> {
  try {
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ id: identifier, password }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { erro: j.erro ?? "Não foi possível entrar." };
    return j.session as Session;
  } catch { return { erro: "Sem conexão. Tente novamente." }; }
}

export type Campo = "email" | "whatsapp" | "instagram";
type R = "ok" | { erro: string; campo?: Campo };
const campoDoErro = (m: string): Campo | undefined => (/e-mail/i.test(m) ? "email" : /whatsapp/i.test(m) ? "whatsapp" : /instagram/i.test(m) ? "instagram" : undefined);

/** Cadastro novo. Pelo site (cliente) cria também a sessão; pelo painel (admin) só grava o cadastro. */
export async function saveClient(c: Client, adminMode: boolean): Promise<R> {
  try {
    const r = adminMode
      ? await fetch("/api/data/clientes", { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ upsert: [c] }) })
      : await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(c) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) return { erro: String(j.erro ?? "Cadastro já existente."), campo: campoDoErro(String(j.erro ?? "")) };
    if (!r.ok) return { erro: j.erro ?? "Não foi possível salvar o cadastro." };
    if (!adminMode && j.session) { current = j.session; emit(); }
    return "ok";
  } catch { return { erro: "Sem conexão. O cadastro NÃO foi salvo, tente novamente." }; }
}

export async function updateClient(c: Client): Promise<R> {
  try {
    const r = await fetch("/api/data/clientes", { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ upsert: [c] }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) return { erro: String(j.erro ?? "Cadastro já existente."), campo: campoDoErro(String(j.erro ?? "")) };
    return r.ok ? "ok" : { erro: j.erro ?? "Não foi possível salvar." };
  } catch { return { erro: "Sem conexão. A alteração NÃO foi salva." }; }
}

/** Recarrega a sessão do servidor (foto, nome, perfil). */
export async function refreshSession() {
  try { const j = await (await fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })).json(); current = j.session ?? null; } catch { /* mantém a atual */ }
  emit();
}
export const goCliente = (aba = "agendamentos") => { window.location.href = `/cliente#${aba}`; };

/** Confere se e-mail/WhatsApp/Instagram já pertencem a outro cadastro (aviso antecipado; o servidor confere de novo ao salvar). Falha de rede não bloqueia. */
export async function checarDuplicado(d: { email?: string; whatsapp?: string; instagram?: string }, exceto?: string): Promise<{ campo: Campo; erro: string } | null> {
  try {
    const r = await fetch("/api/auth/email-disponivel", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ ...d, exceto }) });
    const j = await r.json().catch(() => ({}));
    return r.ok && j.campo ? { campo: j.campo, erro: j.erro } : null;
  } catch { return null; }
}
