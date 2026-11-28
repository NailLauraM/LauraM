// localStorage pode estar bloqueado (iframe com sandbox, modo privado). Nesse caso
// usamos a memória da página como reserva, para o app continuar funcionando na sessão.
const mem = new Map<string, string>();

export function sget(k: string): string | null {
  try { const v = localStorage.getItem(k); if (v !== null) return v; } catch {}
  return mem.get(k) ?? null;
}
export const STORE_EVENT = "laura:store";
const notify = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(STORE_EVENT)); };

export function sset(k: string, v: string): boolean {
  mem.set(k, v);
  try { localStorage.setItem(k, v); } catch {}
  notify();
  return true;
}
export function sdel(k: string) {
  mem.delete(k);
  try { localStorage.removeItem(k); } catch {}
  notify();
}

/** true quando o navegador realmente guarda os dados entre visitas (localStorage liberado). */
export function persistente(): boolean {
  try { const k = "laura:__teste"; localStorage.setItem(k, "1"); const ok = localStorage.getItem(k) === "1"; localStorage.removeItem(k); return ok; } catch { return false; }
}

const PREFIX = "laura:";
const EFEMERAS = ["laura:session", "laura:__teste"];

/** Todos os dados do app (clientes, agenda, serviços, configurações, fotos...) como objeto, para backup. */
export function sdump(): Record<string, string> {
  const out: Record<string, string> = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX)) { const v = localStorage.getItem(k); if (v !== null) out[k] = v; } } } catch {}
  mem.forEach((v, k) => { if (k.startsWith(PREFIX)) out[k] = v; });
  for (const k of EFEMERAS) delete out[k];
  return out;
}

/** Restaura um backup. Nunca apaga o que já existe: só sobrescreve as chaves presentes no arquivo. */
export function srestore(data: Record<string, string>): number {
  let n = 0;
  for (const [k, v] of Object.entries(data)) {
    if (!k.startsWith(PREFIX) || EFEMERAS.includes(k) || typeof v !== "string") continue;
    mem.set(k, v); try { localStorage.setItem(k, v); } catch {} n++;
  }
  if (typeof window !== "undefined") for (const e of ["laura:photos-change", "laura:carousel-change", "laura:session-change"]) window.dispatchEvent(new Event(e));
  notify();
  return n;
}
