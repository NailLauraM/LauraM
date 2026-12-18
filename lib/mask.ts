// Máscaras de entrada. Cada função recebe o texto digitado e devolve o texto formatado.
const d = (v: string) => v.replace(/\D/g, "");

/** Celular BR: (85) 99999-9999 */
export function maskPhone(v: string): string {
  const x = d(v).slice(0, 11);
  if (x.length <= 2) return x.length ? `(${x}` : "";
  if (x.length <= 6) return `(${x.slice(0, 2)}) ${x.slice(2)}`;
  if (x.length <= 10) return `(${x.slice(0, 2)}) ${x.slice(2, 6)}-${x.slice(6)}`;
  return `(${x.slice(0, 2)}) ${x.slice(2, 7)}-${x.slice(7)}`;
}

/** Celular com país: +55 (85) 99999-9999 */
export function maskPhoneIntl(v: string): string {
  let x = d(v);
  if (!x) return "";
  if (x.startsWith("55")) x = x.slice(2);
  x = x.slice(0, 11);
  const nat = maskPhone(x);
  return `+55${nat ? " " + nat : ""}`;
}

/** Data: dd/mm/aaaa */
export function maskDate(v: string): string {
  const x = d(v).slice(0, 8);
  if (x.length <= 2) return x;
  if (x.length <= 4) return `${x.slice(0, 2)}/${x.slice(2)}`;
  return `${x.slice(0, 2)}/${x.slice(2, 4)}/${x.slice(4)}`;
}
export const isoToBr = (iso: string) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join("/") : "");
export function brToIso(br: string): string {
  const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return "";
  const [, dd, mm, yy] = m; const dt = new Date(`${yy}-${mm}-${dd}T12:00:00`);
  return dt.getFullYear() === +yy && dt.getMonth() + 1 === +mm && dt.getDate() === +dd ? `${yy}-${mm}-${dd}` : "";
}

/** Dinheiro: digita só números, formata como 1.234,56 */
export function maskMoney(v: string): string {
  const x = d(v).replace(/^0+/, "");
  if (!x) return "";
  const p = x.padStart(3, "0");
  const int = p.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${int},${p.slice(-2)}`;
}
export const moneyToMask = (n: number) => (n ? maskMoney(String(Math.round(n * 100))) : "");

export const maskCPF = (v: string) => { const x = d(v).slice(0, 11); return x.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"); };
export const maskCEP = (v: string) => { const x = d(v).slice(0, 8); return x.length > 5 ? `${x.slice(0, 5)}-${x.slice(5)}` : x; };

/** Formata minutos como "45 min", "2 h" ou "1 h 30 min". */
export function fmtDur(min: number): string {
  const m = Math.max(0, Math.round(min || 0));
  const h = Math.floor(m / 60), r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${r} min` : `${h} h`;
}
