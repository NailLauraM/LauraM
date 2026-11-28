"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CARTELA, MAX_CORES, corPorCod } from "@/lib/cartela";
import NailCor from "./NailCor";

/** Campo "Cores preferidas": mostra as cores escolhidas e abre a cartela de unhas 3D para escolher. */
export default function CoresPreferidas({ value, onChange, legado, inputClass }: { value: string[]; onChange: (v: string[]) => void; legado?: string; inputClass: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setAberto(true)} className={`${inputClass} flex min-h-[3rem] w-full items-center gap-2 text-left`} aria-haspopup="dialog">
        {value.length === 0 ? (
          <span className="flex-1 text-cocoa/60">{legado ? `Toque para escolher na cartela (antes: ${legado})` : "Toque para escolher na cartela"}</span>
        ) : (
          <span className="flex flex-1 flex-wrap items-center gap-1.5">
            {value.map((c) => <Mini key={c} cod={c} />)}
          </span>
        )}
        <span className="shrink-0 text-xs font-bold text-cocoa/70">{value.length ? "Alterar" : "Escolher"}</span>
      </button>
      {legado && value.length > 0 && <p className="mt-1 text-xs text-cocoa/70">Anotado antes: {legado}</p>}
      {aberto && <Seletor inicial={value} onCancel={() => setAberto(false)} onOk={(v) => { onChange(v); setAberto(false); }} />}
    </div>
  );
}

function Mini({ cod }: { cod: string }) {
  const c = corPorCod(cod);
  if (!c) return null;
  return <span className="inline-flex items-center gap-1 rounded-full bg-cocoa/10 py-0.5 pl-1 pr-2 text-xs font-bold text-cocoa"><NailCor hex={c.hex} glitter={c.glitter} className="h-6 w-2.5" />{cod}</span>;
}

/** Só leitura (ficha da cliente para a ADM). */
export function CoresLista({ cores }: { cores: string[] }) {
  return <span className="flex flex-wrap justify-end gap-1.5">{cores.map((c) => <Mini key={c} cod={c} />)}</span>;
}

function Seletor({ inicial, onCancel, onOk }: { inicial: string[]; onCancel: () => void; onOk: (v: string[]) => void }) {
  const [sel, setSel] = useState<string[]>(inicial);
  const [cheio, setCheio] = useState(false);

  useEffect(() => {
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onCancel(); } };
    window.addEventListener("keydown", esc, true);
    return () => { document.body.style.overflow = o; window.removeEventListener("keydown", esc, true); };
  }, [onCancel]);

  function alternar(cod: string) {
    setCheio(false);
    if (sel.includes(cod)) return setSel(sel.filter((c) => c !== cod));
    if (sel.length >= MAX_CORES) return setCheio(true);
    setSel([...sel, cod]);
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Escolher cores preferidas" className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-3 sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-[#faf8f4] shadow-2xl">
        <div className="shrink-0 border-b border-cocoa/10 px-5 pb-3 pt-5">
          <h2 className="text-lg font-extrabold text-cocoa">Cores preferidas</h2>
          <p className="mt-0.5 text-sm text-cocoa/75">Toque nas unhas para escolher até {MAX_CORES} cores da cartela.</p>
          <div className="mt-3 flex min-h-[2.25rem] flex-wrap items-center gap-1.5" aria-live="polite">
            {sel.length === 0 && <span className="text-sm text-cocoa/60">Nenhuma cor escolhida ainda.</span>}
            {sel.map((c) => {
              const x = corPorCod(c)!;
              return (
                <button key={c} type="button" onClick={() => alternar(c)} aria-label={`Remover cor ${c}`} className="inline-flex items-center gap-1 rounded-full bg-cocoa/10 py-0.5 pl-1 pr-2 text-xs font-bold text-cocoa">
                  <NailCor hex={x.hex} glitter={x.glitter} className="h-6 w-2.5" />{c}<span aria-hidden="true" className="ml-0.5 text-cocoa/60">×</span>
                </button>
              );
            })}
            <span className={`ml-auto text-xs font-bold ${cheio ? "text-rose-700" : "text-cocoa/70"}`}>{sel.length}/{MAX_CORES}{cheio ? " · remova uma para trocar" : ""}</span>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#e9e4dc] p-3 sm:p-4">
          <ul className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-5 sm:gap-x-3 sm:gap-y-4">
            {CARTELA.map((c) => {
              const on = sel.includes(c.cod);
              return (
                <li key={c.cod}>
                  <button type="button" onClick={() => alternar(c.cod)} aria-pressed={on} aria-label={`Cor ${c.cod}${c.glitter ? " com glitter" : ""}`}
                    className={`group relative flex w-full flex-col items-center rounded-2xl px-1 pb-1.5 pt-2 transition ${on ? "bg-white/90 ring-2 ring-[#4a321e]" : "hover:bg-white/50"}`}>
                    <NailCor hex={c.hex} glitter={c.glitter} className="h-20 w-auto transition-transform group-hover:-translate-y-0.5 sm:h-24" />
                    <span className="mt-1 text-xs font-bold tracking-wide text-[#4a321e]">{c.cod}</span>
                    {on && <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-[#4a321e] text-[11px] font-bold text-white">{sel.indexOf(c.cod) + 1}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex shrink-0 justify-between gap-2 border-t border-cocoa/10 bg-[#faf8f4] px-5 py-4">
          <button type="button" onClick={() => { setSel([]); setCheio(false); }} disabled={!sel.length} className="min-h-10 rounded-full px-4 text-sm font-semibold text-cocoa/80 disabled:opacity-40">Limpar</button>
          <div className="flex gap-2">
            <button type="button" onClick={onCancel} className="min-h-10 rounded-full bg-cocoa/10 px-5 text-sm font-semibold text-cocoa">Cancelar</button>
            <button type="button" onClick={() => onOk(sel)} className="min-h-10 rounded-full bg-cocoa px-5 text-sm font-semibold text-white">Confirmar</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
