"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, type Variants } from "framer-motion";
import { content } from "@/lib/content";
import { ArrowIcon, CalendarIcon, ChevronsIcon, InstagramIcon, UserIcon, UserPlusIcon, WhatsAppIcon } from "./Icons";
import SignupModal from "./SignupModal";
import LoginModal from "./LoginModal";
import Carousel from "./Carousel";
import ThemeToggle from "./ThemeToggle";
import { SESSION_EVENT, type Session, getSession, setSession } from "@/lib/auth";
import { usePhotos } from "@/lib/photos";
import { useSiteLinks } from "@/lib/data";
import { goAdmin } from "@/lib/nav";

const container: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.12, delayChildren: 0.08 } } };
const item: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
};

const glass = "bg-white/35 backdrop-blur-xl border border-white/60 shadow-[0_8px_30px_-8px_rgba(74,50,30,0.35)]";
const glassDark = "bg-ink/35 backdrop-blur-xl border border-white/30 shadow-[0_8px_30px_-8px_rgba(74,50,30,0.5)]";

function SmallCard({ href, title, text, image, icon, className = "" }: {
  href: string; title: string; text: string; image: string; icon: React.ReactNode; className?: string;
}) {
  return (
    <motion.a
      variants={item} whileHover={{ y: -4 }} whileTap={{ scale: 0.97 }}
      href={href} target="_blank" rel="noopener noreferrer"
      className={`group relative isolate block min-h-[140px] overflow-hidden rounded-[1.75rem] lg:min-h-[170px] lg:rounded-[2rem] ${className}`}
    >
      <Image src={image} alt="" fill sizes="(min-width:1024px) 240px, 45vw" className="-z-10 object-cover transition-transform duration-700 group-hover:scale-110" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/50 via-transparent to-transparent" />
      <div className={`absolute inset-x-2 bottom-2 rounded-[1.25rem] p-2.5 lg:inset-x-2.5 lg:bottom-2.5 lg:rounded-[1.5rem] lg:p-3.5 ${glassDark}`}>
        <div className="flex items-center justify-between">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-cocoa text-sand lg:h-10 lg:w-10">{icon}</span>
          <ArrowIcon className="h-4 w-4 text-white transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 lg:h-5 lg:w-5" />
        </div>
        <p className="mt-2 text-[13px] font-semibold leading-tight text-white lg:mt-3 lg:text-[15px]">{title}</p>
        <p className="mt-0.5 hidden text-xs text-white lg:block">{text}</p>
      </div>
    </motion.a>
  );
}

export default function BioLink() {
  const c = content;
  const [signup, setSignup] = useState(false);
  const [login, setLogin] = useState(false);
  const [session, setS] = useState<Session | null>(null);
  const { photos } = usePhotos();
  const site = useSiteLinks();
  useEffect(() => {
    const sync = () => setS(getSession() ?? null);
    sync();
    window.addEventListener(SESSION_EVENT, sync);
    return () => window.removeEventListener(SESSION_EVENT, sync);
  }, []);
  useEffect(() => { if (location.hash === "#cadastro") setSignup(true); }, []);

  return (
    <main className="relative min-h-dvh overflow-x-hidden">
      <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-beige/50 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-96 w-96 rounded-full bg-sand blur-3xl" />

      <motion.div variants={container} initial="hidden" animate="show"
        className="relative mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-5 pt-4 lg:min-h-screen lg:max-w-6xl lg:justify-center lg:gap-6 lg:px-10 lg:py-8">

        {/* Topo: logo + Entrar / Cadastrar-se */}
        <motion.header variants={item} className="flex items-center justify-between">
          <Image src="/images/logo.png" alt={c.name} width={118} height={58} priority className="logo-adapt h-auto w-[72px] shrink-0 sm:w-[86px] lg:w-[130px]" />
          {session ? (
            <nav className="flex items-center gap-1.5 sm:gap-2" aria-label="Conta">
              <ThemeToggle compact />
              <span className={`flex h-10 max-w-[130px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-cocoa lg:h-11 lg:max-w-none lg:px-5 lg:text-sm ${glass}`}>
                <UserIcon className="h-4 w-4 shrink-0" /><span className="truncate">Olá, {session.name}</span>
              </span>
              {session.role === "admin" && (
                <button onClick={goAdmin} className="h-10 rounded-full bg-cocoa px-4 text-[13px] font-bold text-white lg:h-11 lg:px-6 lg:text-sm">Painel</button>
              )}
              <button onClick={() => setSession(null)} className="h-10 rounded-full px-2 text-[13px] font-semibold text-cocoa/85 underline underline-offset-4 lg:text-sm">Sair</button>
            </nav>
          ) : (
          <nav className="flex items-center gap-1.5 sm:gap-2" aria-label="Conta">
            <ThemeToggle compact />
            <button onClick={() => setLogin(true)} aria-label="Entrar"
              className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-cocoa transition active:scale-95 lg:h-11 lg:px-5 lg:text-sm ${glass}`}>
              <UserIcon className="h-4 w-4" /><span className="hidden min-[360px]:inline">Entrar</span>
            </button>
            <div className="relative">
              <motion.span aria-hidden className="absolute inset-0 rounded-full bg-cocoa"
                animate={{ scale: [1, 1.18], opacity: [0.35, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }} />
              <motion.button onClick={() => setSignup(true)} whileTap={{ scale: 0.95 }}
                className="relative flex h-10 items-center gap-1.5 rounded-full bg-cocoa px-3.5 text-[13px] font-bold text-white shadow-lg shadow-cocoa/30 lg:h-11 lg:px-6 lg:text-sm">
                <UserPlusIcon className="h-4 w-4" /><span className="min-[360px]:hidden">Cadastrar</span><span className="hidden min-[360px]:inline">Cadastrar-se</span>
              </motion.button>
            </div>
          </nav>
          )}
        </motion.header>

        <div className="grid grid-cols-[1fr_120px] items-center gap-4 lg:grid-cols-[1.05fr_1fr] lg:items-stretch lg:gap-x-16 lg:gap-y-6">
          {/* Texto */}
          <motion.div variants={item} className="lg:col-start-1 lg:row-start-1 lg:self-end lg:pt-4">
            <span className="mb-2 inline-block text-[11px] font-semibold uppercase tracking-[0.14em] text-cocoa/75">{c.badge}</span>
            <h1 className="text-[1.6rem] font-extrabold leading-[1.05] tracking-tight text-cocoa lg:text-5xl">{c.headline}</h1>
            <p className="mt-2 text-[13px] leading-snug text-cocoa/85 lg:mt-3 lg:max-w-md lg:text-lg lg:leading-relaxed">{c.subheadline}</p>
          </motion.div>

          {/* Foto (compacta no mobile, grande no desktop) */}
          <motion.div variants={item} className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="relative h-[168px] overflow-hidden rounded-[1.75rem] bg-beige shadow-[0_20px_40px_-20px_rgba(74,50,30,0.5)] lg:h-full lg:min-h-[560px] lg:rounded-[3rem]">
              <Image src={photos.hero} alt={c.heroPhotoAlt} fill priority sizes="(min-width:1024px) 520px, 120px" className="object-cover object-[50%_22%]" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-transparent" />
              <span className={`absolute bottom-4 left-4 hidden rounded-full px-4 py-2 text-xs font-medium tracking-wide text-cocoa lg:block ${glass}`}>{c.badge}</span>
            </div>
          </motion.div>

          {/* Grid de cards */}
          <div className="col-span-2 grid h-[340px] grid-cols-[1.15fr_1fr] grid-rows-2 gap-3 lg:col-span-1 lg:col-start-1 lg:row-start-2 lg:h-auto lg:grid-cols-2 lg:grid-rows-none lg:gap-4">
            <motion.div variants={item} whileTap={{ scale: 0.98 }} className="row-span-2 lg:col-span-2 lg:row-span-1">
              <Link href={c.links.agendar} className="group relative isolate block h-full min-h-[250px] overflow-hidden rounded-[1.75rem] lg:min-h-[210px] lg:rounded-[2.25rem]">
                <Image src={photos.agendar} alt="" fill sizes="(min-width:1024px) 520px, 55vw" className="-z-10 object-cover object-center transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/45 via-transparent to-transparent" />
                <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white lg:hidden ${glassDark}`}>Destaque</span>
                <div className={`absolute inset-x-2 bottom-2 rounded-[1.4rem] p-3 lg:inset-x-3 lg:bottom-3 lg:rounded-[1.75rem] lg:p-4 ${glassDark}`}>
                  <div className="flex items-center gap-2 text-white">
                    <CalendarIcon className="h-5 w-5 shrink-0" />
                    <p className="text-[15px] font-bold leading-tight lg:text-lg">{c.cards.agendar.title}</p>
                  </div>
                  <p className="mt-1 hidden text-sm text-white lg:block">{c.cards.agendar.text}</p>
                  <span className="mt-3 flex h-12 items-center justify-between rounded-full bg-cocoa p-1 pl-4 text-[13px] font-semibold text-sand shadow-lg shadow-cocoa/30 lg:h-14 lg:p-1.5 lg:pl-6 lg:text-[15px]">
                    <span className="lg:hidden">Reservar</span><span className="hidden lg:inline">{c.cards.agendar.cta}</span>
                    <span className="flex h-10 items-center rounded-full bg-sand px-3 text-cocoa lg:h-11 lg:px-4">
                      <ChevronsIcon className="h-4 w-7 transition-transform group-hover:translate-x-1 lg:w-8" />
                    </span>
                  </span>
                </div>
              </Link>
            </motion.div>
            <SmallCard href={site.whatsapp} title={c.cards.whatsapp.title} text={c.cards.whatsapp.text} image={photos.whatsapp} icon={<WhatsAppIcon className="h-4 w-4 lg:h-5 lg:w-5" />} />
            <SmallCard href={site.instagram} title={c.cards.instagram.title} text={site.handle} image={photos.instagram} icon={<InstagramIcon className="h-4 w-4 lg:h-5 lg:w-5" />} />
          </div>
        </div>

        <motion.div variants={item} className="min-w-0"><Carousel /></motion.div>

        <motion.p variants={item} className="text-center text-xs text-cocoa/70 lg:text-left">
          © 2026 Laura M. Nail Designer
        </motion.p>
      </motion.div>

      <SignupModal open={signup} onClose={() => setSignup(false)} />
      <LoginModal open={login} onClose={() => setLogin(false)} onSignup={() => { setLogin(false); setSignup(true); }} />
    </main>
  );
}
