"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { refreshData, useErroGravacao } from "@/lib/data";
import ThemeToggle from "./ThemeToggle";
import { type Session, SESSION_EVENT, getSession, logout } from "@/lib/auth";
import UserMenu from "./UserMenu";
import { Icon } from "./admin/ui";
import Inicio from "./admin/Inicio";
import Agenda from "./admin/Agenda";
import Clientes from "./admin/Clientes";
import Aniversariantes from "./admin/Aniversariantes";
import Servicos from "./admin/Servicos";
import Faturamento from "./admin/Faturamento";
import Pagamentos from "./admin/Pagamentos";
import Fidelidade from "./admin/Fidelidade";
import Ranking from "./admin/Ranking";
import Compras from "./admin/Compras";
import Configuracoes from "./admin/Configuracoes";
import Mensagens from "./admin/Mensagens";
import EmBreve from "./admin/EmBreve";

const MENU: { id: string; icon: string }[] = [
  { id: "Início", icon: "home" }, { id: "Agenda", icon: "calendar" }, { id: "Clientes", icon: "users" }, { id: "Aniversariantes", icon: "cake" },
  { id: "Serviços", icon: "sparkles" }, { id: "Faturamento", icon: "dollar" }, { id: "Pagamentos", icon: "card" }, { id: "Precificação", icon: "diamond" },
  { id: "Fidelidade", icon: "star" }, { id: "Estoque", icon: "box" }, { id: "Ranking", icon: "crown" }, { id: "Compras", icon: "bag" }, { id: "Mensagens", icon: "chat" }, { id: "Configurações", icon: "gear" },
];

export default function AdminPanel({ initialTab = "Início" }: { initialTab?: string }) {
  const [session, setS] = useState<Session | null | undefined>(undefined);
  const [tab, setTab] = useState(initialTab);
  const [open, setOpen] = useState(false);
  const erroGravacao = useErroGravacao();
  const [rk, setRk] = useState(0);
  const [spin, setSpin] = useState(0);

  useEffect(() => {
    const sync = () => setS(getSession());
    sync();
    window.addEventListener(SESSION_EVENT, sync);
    return () => window.removeEventListener(SESSION_EVENT, sync);
  }, []);
  const go = (t: string) => { setTab(t); setOpen(false); window.scrollTo(0, 0); };
  const refresh = () => {
    setSpin((n) => n + 1); setRk((n) => n + 1);
    void refreshData(); window.dispatchEvent(new Event(SESSION_EVENT));
  };
  const sair = () => { void logout(); };

  if (session === undefined) return null;
  if (session?.role !== "admin") {
    return (
      <main className="grid min-h-dvh place-items-center px-6 text-center">
        <div>
          <h1 className="text-2xl font-extrabold text-cocoa">Acesso restrito</h1>
          <p className="mt-2 text-cocoa/85">Entre com a conta da administradora.</p>
          <Link href="/" className="mt-6 inline-block rounded-full bg-cocoa px-6 py-3 text-sm font-semibold text-white">Ir para o início</Link>
        </div>
      </main>
    );
  }

  const nav = (anim: boolean) => {
    const entrada = (i: number) => ({ initial: anim ? { opacity: 0, x: -18 } : false, animate: { opacity: 1, x: 0 }, transition: { delay: anim ? 0.1 + i * 0.045 : 0, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } });
    return (
    <nav aria-label="Menu do painel" className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-6"><button type="button" aria-label="Voltar ao início" onClick={() => go("Início")} className="cursor-pointer"><Image src="/images/logo.png" alt="Laura M. Nail Designer" width={118} height={58} className="h-auto w-28 brightness-0 invert" /></button></div>
      <ul className="flex-1 space-y-1 overflow-y-auto px-3 pb-5 [scrollbar-width:none]">
        {MENU.map((m, i) => (
          <motion.li key={m.id} {...entrada(i)}>
            <button onClick={() => go(m.id)} aria-current={tab === m.id ? "page" : undefined}
              className={`relative flex w-full items-center gap-3 rounded-2xl border-l-4 px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${tab === m.id ? "border-beige bg-white/12 text-white" : "border-transparent text-white/70 hover:bg-white/8"}`}>
              <Icon name={m.icon} className="h-[18px] w-[18px] shrink-0" />{m.id}
            </button>
          </motion.li>
        ))}
        <motion.li {...entrada(MENU.length)}>
        <Link href="/" className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-medium text-white/70 hover:bg-white/8"><Icon name="home" className="h-[18px] w-[18px]" />Ver site</Link>
        </motion.li>
        <motion.li {...entrada(MENU.length + 1)}>
        <button onClick={sair} className="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-[15px] font-medium text-white/70 hover:bg-white/8"><Icon name="logout" className="h-[18px] w-[18px]" />Sair</button>
        </motion.li>
      </ul>
    </nav>
    );
  };

  const page = (
    <>
      {tab === "Início" && <Inicio go={go} />}
      {tab === "Agenda" && <Agenda />}
      {tab === "Clientes" && <Clientes />}
      {tab === "Aniversariantes" && <Aniversariantes />}
      {tab === "Serviços" && <Servicos />}
      {tab === "Faturamento" && <Faturamento />}
      {tab === "Pagamentos" && <Pagamentos />}
      {tab === "Precificação" && <EmBreve nome="Precificação" icon="diamond" />}
      {tab === "Fidelidade" && <Fidelidade />}
      {tab === "Estoque" && <EmBreve nome="Estoque" icon="box" />}
      {tab === "Ranking" && <Ranking />}
      {tab === "Compras" && <Compras />}
      {tab === "Mensagens" && <Mensagens />}
      {tab === "Configurações" && <Configuracoes />}
    </>
  );

  return (
    <div className="relative min-h-dvh overflow-x-hidden lg:pl-64">
      <div className="pointer-events-none fixed -right-24 top-10 h-96 w-96 rounded-full bg-beige/60 blur-3xl" />
      <div className="pointer-events-none fixed bottom-0 left-1/3 h-80 w-80 rounded-full bg-sand blur-3xl" />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-[#2c1d10] lg:block">{nav(false)}</aside>

      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-[#faf8f4]/80 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <button aria-label="Abrir menu" onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-full bg-cocoa text-white"><Icon name="menu" /></button>
        <button type="button" aria-label="Voltar ao início" onClick={() => go("Início")} className="cursor-pointer"><Image src="/images/logo.png" alt="Laura M. Nail Designer" width={118} height={58} className="logo-adapt h-auto w-20" /></button>
        <div className="flex items-center gap-1.5">
          <button aria-label="Atualizar informações" onClick={refresh} className="grid h-11 w-11 place-items-center rounded-full border border-white/60 bg-white/40 text-cocoa backdrop-blur-xl">
            <motion.span animate={{ rotate: spin * 360 }} transition={{ duration: 0.7, ease: "easeInOut" }}><Icon name="refresh" /></motion.span>
          </button>
          <ThemeToggle className="!shadow-none" />
          <UserMenu session={session} />
        </div>
      </header>
      <div className="fixed right-6 top-5 z-30 hidden items-center gap-2 lg:flex">
        <button aria-label="Atualizar informações" onClick={refresh} className="grid h-11 w-11 place-items-center rounded-full border border-white/60 bg-white/40 text-cocoa shadow-md backdrop-blur-xl">
          <motion.span animate={{ rotate: spin * 360 }} transition={{ duration: 0.7, ease: "easeInOut" }}><Icon name="refresh" /></motion.span>
        </button><ThemeToggle /><UserMenu session={session} /></div>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-40 lg:hidden" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 1 }}>
            <motion.div className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={() => setOpen(false)} />
            <motion.aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[#2c1d10] shadow-2xl" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", damping: 32, stiffness: 300 }}>
              <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="absolute right-3 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white"><Icon name="x" /></button>
              {nav(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="relative mx-auto w-full min-w-0 max-w-5xl px-4 pb-16 pt-4 sm:px-6 lg:pt-8">
        {erroGravacao && <p role="alert" className="mb-4 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-900">{erroGravacao}</p>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${tab}-${rk}`} className="stagger" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease: "easeOut" }}>
            {page}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
