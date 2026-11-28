"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloseIcon, UserIcon } from "./Icons";
import { login, setSession } from "@/lib/auth";
import { goAdmin } from "@/lib/nav";
import { maskPhone } from "@/lib/mask";

const input =
  "w-full min-w-0 max-w-full rounded-2xl border border-cocoa/15 bg-white/80 px-4 py-3 text-base text-cocoa placeholder:text-cocoa/35 outline-none focus:border-cocoa focus:ring-4 focus:ring-beige/60";

export default function LoginModal({ open, onClose, onSignup }: { open: boolean; onClose: () => void; onSignup: () => void }) {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e?: { preventDefault: () => void }) {
    e?.preventDefault();
    setBusy(true); setMsg("");
    const s = await login(id, pw);
    setBusy(false);
    if ("erro" in s) { setMsg(s.erro); return; }
    setSession(s);
    setPw("");
    onClose();
    if (s.role === "admin") goAdmin();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden bg-ink/40 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.form
            role="dialog" aria-modal="true" aria-label="Entrar" onSubmit={submit}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); submit(); } }}
            initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="relative w-full max-w-sm rounded-t-[2rem] bg-[#faf8f4] p-6 pb-8 shadow-2xl sm:rounded-[2rem]"
          >
            <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa"><CloseIcon className="h-5 w-5" /></button>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-cocoa text-white"><UserIcon className="h-6 w-6" /></span>
            <h2 className="mt-4 text-2xl font-extrabold text-cocoa">Entrar</h2>
            <p className="mt-1 text-sm text-cocoa/85">Clientes: use o celular cadastrado e, como senha, sua data de nascimento.</p>
            <label className="mt-4 block text-[13px] font-semibold text-cocoa">Celular ou usuário
              <input value={id} onChange={(e) => setId(/^[\d(]/.test(e.target.value) ? maskPhone(e.target.value) : e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="(85) 99999-9999 ou usuário" className={`${input} mt-1.5 font-normal`} />
            </label>
            <label className="mt-3 block text-[13px] font-semibold text-cocoa">Senha
              <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete="current-password" autoCapitalize="none" autoCorrect="off" placeholder="Sua data de nascimento" className={`${input} mt-1.5 font-normal`} />
            </label>
            {msg && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{msg}</p>}
            <button type="button" onClick={() => submit()} disabled={busy || !id || !pw} className="mt-4 h-12 w-full rounded-full bg-cocoa font-semibold text-white disabled:opacity-50">{busy ? "Entrando..." : "Entrar"}</button>
            <button type="button" onClick={onSignup} className="mt-3 w-full text-sm font-semibold text-cocoa underline underline-offset-4">Ainda não tenho cadastro</button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
