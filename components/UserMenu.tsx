"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { type Session, goCliente, setSession } from "@/lib/auth";
import { goAdmin, goHome } from "@/lib/nav";
import { Icon } from "./admin/ui";

export function Avatar({ foto, nome, className = "h-10 w-10 text-sm" }: { foto?: string; nome: string; className?: string }) {
  const ini = nome.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?";
  // eslint-disable-next-line @next/next/no-img-element
  return foto ? <img src={foto} alt="" className={`shrink-0 rounded-full object-cover ${className}`} /> : <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-cocoa font-bold text-white ${className}`}>{ini}</span>;
}

/** Foto da cliente logada no cabeçalho; ao tocar abre o menu com as funções dela. */
export default function UserMenu({ session }: { session: Session }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const fora = (e: MouseEvent | TouchEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", fora); document.addEventListener("touchstart", fora); window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("touchstart", fora); window.removeEventListener("keydown", esc); };
  }, [open]);

  const temCadastro = session.cadastro !== false && !!session.phone; // a administradora principal não tem painel de cliente
  const itens: { label: string; icon: string; on: () => void }[] = [
    ...(session.role === "admin" ? [{ label: "Painel administrativo", icon: "gear", on: goAdmin }] : []),
    ...(temCadastro ? [
      { label: "Meus agendamentos", icon: "calendar", on: () => goCliente("agendamentos") },
      { label: "Cartão fidelidade", icon: "star", on: () => goCliente("fidelidade") },
      { label: "Configurações", icon: "gear", on: () => goCliente("configuracoes") },
    ] : []),
    { label: "Agendar horário", icon: "sparkles", on: () => { window.location.href = "/agendar"; } },
  ];
  const sair = () => { setSession(null); goHome(); };

  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label={`Menu de ${session.name}`} aria-haspopup="menu" aria-expanded={open}
        className="flex h-11 items-center gap-2 rounded-full border border-white/60 bg-white/40 py-0.5 pl-0.5 pr-3 text-[13px] font-semibold text-cocoa backdrop-blur-xl transition active:scale-95">
        <Avatar foto={session.foto} nome={session.name} className="h-10 w-10 text-sm" />
        <span className="hidden max-w-[110px] truncate min-[380px]:inline">Olá, {session.name}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-3xl bg-[#faf8f4] p-2 shadow-2xl ring-1 ring-cocoa/10">
            <div className="flex items-center gap-3 px-3 py-2.5">
              <Avatar foto={session.foto} nome={session.name} className="h-11 w-11 text-base" />
              <p className="min-w-0 truncate text-sm font-bold text-cocoa">{session.name}</p>
            </div>
            <div className="my-1 h-px bg-cocoa/10" />
            {itens.map((i) => (
              <button key={i.label} role="menuitem" onClick={() => { setOpen(false); i.on(); }} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-cocoa hover:bg-sand/80">
                <Icon name={i.icon} className="h-[18px] w-[18px]" />{i.label}
              </button>
            ))}
            <div className="my-1 h-px bg-cocoa/10" />
            <button role="menuitem" onClick={sair} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-rose-800 hover:bg-sand/80"><Icon name="logout" className="h-[18px] w-[18px]" />Sair</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
