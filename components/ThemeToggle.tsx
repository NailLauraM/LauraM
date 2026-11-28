"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { STORE_EVENT, sget, sset } from "@/lib/storage";
import { Icon } from "./admin/ui";

const KEY = "laura:theme";

export function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => {
      const d = sget(KEY) === "dark";
      document.documentElement.classList.toggle("dark", d);
      setDark(d);
    };
    sync();
    window.addEventListener(STORE_EVENT, sync);
    return () => window.removeEventListener(STORE_EVENT, sync);
  }, []);
  return { dark, toggle: () => sset(KEY, dark ? "light" : "dark") };
}

/** Botão de modo claro/escuro. A escolha fica salva e vale para o site e o painel. */
export default function ThemeToggle({ className = "", compact }: { className?: string; compact?: boolean }) {
  const { dark, toggle } = useTheme();
  return (
    <button onClick={toggle} aria-label={dark ? "Ativar modo claro" : "Ativar modo escuro"} title={dark ? "Modo claro" : "Modo escuro"}
      className={`grid ${compact ? "h-10 w-10 lg:h-11 lg:w-11" : "h-11 w-11"} shrink-0 place-items-center overflow-hidden rounded-full border border-white/60 bg-white/40 text-cocoa shadow-lg backdrop-blur-xl transition active:scale-90 ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={dark ? "moon" : "sun"} initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.4, opacity: 0 }} transition={{ duration: 0.22 }}>
          <Icon name={dark ? "moon" : "sun"} />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
