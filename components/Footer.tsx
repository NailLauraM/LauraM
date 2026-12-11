"use client";

import { useEffect, useRef, useState } from "react";
import { content } from "@/lib/content";
import { PinIcon } from "./Icons";

// Rodapé com o endereço do studio. Ao tocar, abre a rota no Google Maps ou no Waze.
export default function Footer({ className = "" }: { className?: string }) {
  const { label, query } = content.address;
  const q = encodeURIComponent(query);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", esc); };
  }, [open]);

  const opt = "flex-1 rounded-full border border-beige bg-white/40 px-4 py-2 text-center text-[13px] font-semibold text-cocoa transition hover:bg-white/70 active:scale-95";

  return (
    <footer ref={ref} className={`relative px-4 pb-6 pt-2 text-center text-xs text-cocoa/70 ${className}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="true"
        aria-label={`Endereço: ${label}. Abrir rota`}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-cocoa transition hover:bg-white/40 active:scale-95">
        <PinIcon className="h-4 w-4 shrink-0" />
        <span className="underline decoration-cocoa/30 underline-offset-4">{label}</span>
      </button>
      {open && (
        <div role="group" aria-label="Abrir rota" className="mx-auto mt-2 flex max-w-xs gap-2">
          <a className={opt} href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>Google Maps</a>
          <a className={opt} href={`https://waze.com/ul?q=${q}&navigate=yes`} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>Waze</a>
        </div>
      )}
      <p className="mt-1">© 2026 Laura M. Nail Designer</p>
    </footer>
  );
}
