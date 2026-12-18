"use client";
import { useRef, useState } from "react";
import { useScrollLock } from "@/lib/useScrollLock";
import { brToIso, isoToBr, maskDate, maskMoney, maskPhone, maskPhoneIntl } from "@/lib/mask";
import { AnimatePresence, motion } from "framer-motion";

const P: Record<string, string> = {
  home: "m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z",
  calendar: "M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  cake: "M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 7v4M12 7v4M17 7v4",
  sparkles: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z",
  dollar: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v12M15 9.5C15 8.1 13.7 7 12 7s-3 1.1-3 2.5 1.3 2.5 3 2.5 3 1.1 3 2.5-1.3 2.5-3 2.5-3-1.1-3-2.5",
  card: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 10h20",
  diamond: "M6 3h12l4 6-10 13L2 9zM2 9h20",
  star: "m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2 1.2-6.8-5-4.9 6.9-1z",
  box: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  crown: "m2 7 5 5 5-8 5 8 5-5-2 12H4z",
  bag: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  menu: "M4 6h16M4 12h16M4 18h16",
  plus: "M12 5v14M5 12h14",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14",
  left: "m15 18-6-6 6-6",
  right: "m9 18 6-6-6-6",
  x: "M6 6l12 12M18 6 6 18",
  check: "m5 12.5 4.5 4.5L19 7.5",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  refresh: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
  cal2: "M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18",
  chat: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  gift: "M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z",
};
export function Icon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={P[name] ?? ""} />
    </svg>
  );
}

export const inp =
  "block w-full min-w-0 max-w-full appearance-none rounded-2xl border border-cocoa/15 bg-white/85 px-4 py-3 text-base text-cocoa placeholder:text-cocoa/35 outline-none transition focus:border-cocoa focus:ring-4 focus:ring-beige/60 disabled:opacity-50";

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[13px] font-semibold text-cocoa">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-cocoa/75">{hint}</span>}
    </label>
  );
}

export function Btn({ children, onClick, kind = "primary", type = "button", disabled, className = "" }: {
  children: React.ReactNode; onClick?: () => void; kind?: "primary" | "soft" | "danger"; type?: "button" | "submit"; disabled?: boolean; className?: string;
}) {
  const k = kind === "primary" ? "bg-cocoa text-white shadow-md shadow-cocoa/20" : kind === "danger" ? "bg-sand text-rose-800" : "bg-sand text-cocoa";
  return (
    <button type={type} disabled={disabled} onClick={onClick}
      className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition active:scale-95 disabled:opacity-40 ${k} ${className}`}>
      {children}
    </button>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`min-w-0 rounded-3xl bg-white/55 p-4 shadow-sm ring-1 ring-white/70 backdrop-blur-xl ${className}`}>{children}</div>;
}

export function Stat({ label, value, sub, dark }: { label: string; value: string; sub?: string; dark?: boolean }) {
  return (
    <div className={`rise min-w-0 rounded-3xl p-4 backdrop-blur-xl ${dark ? "stat-hero bg-ink/90 text-white shadow-lg shadow-ink/25" : "bg-white/55 text-cocoa ring-1 ring-white/70"}`}>
      <p className={`text-xs font-semibold uppercase tracking-wider ${dark ? "opacity-90" : "text-cocoa/75"}`}>{label}</p>
      <p className="mt-1 truncate text-2xl font-extrabold">{value}</p>
      {sub && <p className={`mt-0.5 text-xs ${dark ? "opacity-90" : "text-cocoa/75"}`}>{sub}</p>}
    </div>
  );
}

export function Title({ children, sub, action }: { children: React.ReactNode; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="rise mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="text-2xl font-extrabold text-cocoa">{children}</h1>{sub && <p className="mt-0.5 text-sm text-cocoa/75">{sub}</p>}</div>
      {action}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-cocoa/20 p-5 text-center text-sm text-cocoa/75">{children}</p>;
}

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  useScrollLock(open);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center overflow-x-hidden bg-ink/40 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 50, opacity: 0 }} transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="relative flex max-h-[92dvh] w-full min-w-0 max-w-lg flex-col overflow-hidden rounded-t-[2rem] bg-[#faf8f4] shadow-2xl sm:rounded-[2rem]">
            <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
              <h2 className="min-w-0 truncate text-xl font-extrabold text-cocoa">{title}</h2>
              <button onClick={onClose} aria-label="Fechar" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-cocoa"><Icon name="x" /></button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-5 pb-5">{children}</div>
            {footer && <div className="flex gap-3 border-t border-cocoa/10 px-5 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export type ConfirmState = { title: string; text?: string; label?: string; onYes: () => void } | null;

/** Pop-up de confirmação para exclusões. Uso: const [ask, node] = useConfirm(); ask({ title, onYes }); e renderize {node}. */
export function useConfirm(): [(c: NonNullable<ConfirmState>) => void, React.ReactNode] {
  const [c, setC] = useState<ConfirmState>(null);
  useScrollLock(!!c);
  const node = (
    <AnimatePresence>
      {c && (
        <motion.div className="fixed inset-0 z-[90] grid place-items-center bg-ink/50 p-5 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && setC(null)} onKeyDown={(e) => e.key === "Escape" && setC(null)}>
          <motion.div role="alertdialog" aria-modal="true" aria-label={c.title} initial={{ scale: 0.92, opacity: 0, y: 12 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", damping: 26, stiffness: 320 }} className="w-full max-w-sm rounded-[2rem] bg-[#faf8f4] p-6 text-center shadow-2xl">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-rose-100 text-rose-800"><Icon name="trash" className="h-6 w-6" /></span>
            <h2 className="mt-4 text-xl font-extrabold text-cocoa">{c.title}</h2>
            <p className="mt-1.5 text-sm text-cocoa/85">{c.text ?? "Esta ação não pode ser desfeita."}</p>
            <div className="mt-5 flex gap-3">
              <Btn kind="soft" className="flex-1" onClick={() => setC(null)}>Não, manter</Btn>
              <Btn className="flex-1 !bg-rose-700 !text-white" onClick={() => { const y = c.onYes; setC(null); y(); }}>{c.label ?? "Sim, excluir"}</Btn>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  return [setC, node];
}

/** Campo de data com máscara dd/mm/aaaa e botão de calendário. value/onChange usam ISO (aaaa-mm-dd). */
export function DateField({ value, onChange, min, max, className = "" }: { value: string; onChange: (iso: string) => void; min?: string; max?: string; className?: string }) {
  const [txt, setTxt] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const shown = txt ?? isoToBr(value);
  // O seletor nativo fica DENTRO do botão do calendário (transparente, tocável): o toque cai direto no
  // <input type="date">, que é o único jeito que abre o calendário em todos os celulares (iOS/Android) e desktops.
  const open = () => { try { ref.current?.showPicker?.(); } catch { /* o toque direto no input já abre */ } };
  return (
    <div className="relative">
      <input className={`${inp} pr-14 ${className}`} inputMode="numeric" placeholder="dd/mm/aaaa" maxLength={10} value={shown} aria-label="Data"
        onChange={(e) => { const m = maskDate(e.target.value); setTxt(m); const iso = brToIso(m); if (iso) onChange(iso); else if (m === "") onChange(""); }}
        onBlur={() => setTxt(null)} />
      <span className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-sand text-cocoa">
        <Icon name="cal2" className="h-4 w-4" />
        <input ref={ref} type="date" aria-label="Abrir calendário" min={min} max={max} value={value} onClick={open}
          onChange={(e) => { setTxt(null); onChange(e.target.value); }}
          className="absolute inset-0 h-full w-full cursor-pointer rounded-full opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer" />
      </span>
    </div>
  );
}

/** Dinheiro com máscara. value é o texto mascarado (ex.: 1.234,56). */
/** Duração em horas + minutos; o valor guardado continua em minutos. */
export function DurInput({ value, onChange }: { value: number; onChange: (min: number) => void }) {
  const h = Math.floor((value || 0) / 60), m = (value || 0) % 60;
  const num = (v: string) => Math.max(0, parseInt(v.replace(/\D/g, "")) || 0);
  return (
    <div className="flex items-center gap-2">
      <input aria-label="Horas" className={inp} inputMode="numeric" value={h} onChange={(e) => onChange(num(e.target.value) * 60 + m)} />
      <span className="text-sm font-semibold text-cocoa">h</span>
      <input aria-label="Minutos" className={inp} inputMode="numeric" value={m} onChange={(e) => onChange(h * 60 + Math.min(59, num(e.target.value)))} />
      <span className="text-sm font-semibold text-cocoa">min</span>
    </div>
  );
}

export function MoneyInput({ value, onChange, placeholder = "0,00", className = "" }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return <input className={`${inp} ${className}`} inputMode="numeric" placeholder={placeholder} value={value} aria-label="Valor em reais" onChange={(e) => onChange(maskMoney(e.target.value))} />;
}

export function PhoneInput({ value, onChange, intl, className = "", ...rest }: { value: string; onChange: (v: string) => void; intl?: boolean; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return <input {...rest} className={`${inp} ${className}`} inputMode="tel" placeholder={intl ? "+55 (85) 99999-9999" : "(85) 99999-9999"} value={value} onChange={(e) => onChange(intl ? maskPhoneIntl(e.target.value) : maskPhone(e.target.value))} />;
}

/** Selos do cartão fidelidade em linhas proporcionais (10 selos = 5 em cima e 5 embaixo). Com `onPick`, cada selo vira um botão (uso da administradora). */
export function SelosGrid({ meta, n, size = "md", onPick }: { meta: number; n: number; size?: "sm" | "md"; onPick?: (indice: number) => void }) {
  const cols = meta > 5 ? Math.ceil(meta / 2) : meta;
  const max = size === "sm" ? `${cols * 2.75}rem` : `${cols * 3.75}rem`;
  return (
    <div className="mx-auto mt-4 grid gap-2 sm:gap-2.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: max }}>
      {Array.from({ length: meta }, (_, i) => {
        const cheio = i < n;
        const cls = `grid aspect-square w-full place-items-center rounded-full ${cheio ? "bg-cocoa text-white" : "border border-dashed border-cocoa/30 text-cocoa/60"}`;
        const ic = <Icon name="star" className={size === "sm" ? "h-1/2 w-1/2" : "h-5 w-5 sm:h-6 sm:w-6"} />;
        return onPick
          ? <button key={i} type="button" onClick={() => onPick(i)} aria-label={cheio ? `Remover selo ${i + 1}` : `Adicionar selo ${i + 1}`} aria-pressed={cheio} className={`${cls} transition active:scale-95`}>{ic}</button>
          : <span key={i} className={cls}>{ic}</span>;
      })}
    </div>
  );
}
