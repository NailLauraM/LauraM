"use client";

import PasswordInput from "./PasswordInput";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloseIcon, UserIcon } from "./Icons";
import { login, setSession } from "@/lib/auth";
import { goAdmin } from "@/lib/nav";
import { maskPhone } from "@/lib/mask";
import { useScrollLock } from "@/lib/useScrollLock";

const input =
  "w-full min-w-0 max-w-full rounded-2xl border border-cocoa/15 bg-white/80 px-4 py-3 text-base text-cocoa placeholder:text-cocoa/35 outline-none focus:border-cocoa focus:ring-4 focus:ring-beige/60";

export default function LoginModal({ open, onClose, onSignup }: { open: boolean; onClose: () => void; onSignup: () => void }) {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState("");
  const [info, setInfo] = useState("");
  useScrollLock(open);

  async function recover() {
    setBusy(true); setMsg(""); setInfo("");
    try {
      const r = await fetch("/api/auth/esqueci-senha", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ email }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setInfo(j.mensagem ?? "Pedido enviado."); else setMsg(j.erro ?? "Não foi possível enviar.");
    } catch { setMsg("Sem conexão. Tente novamente."); }
    setBusy(false);
  }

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
            role="dialog" aria-modal="true" aria-label="Entrar" onSubmit={(e) => { e.preventDefault(); void (forgot ? recover() : submit()); }}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); void (forgot ? recover() : submit()); } }}
            initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="relative w-full max-w-sm rounded-t-[2rem] bg-[#faf8f4] p-6 pb-8 shadow-2xl sm:rounded-[2rem]"
          >
            <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa"><CloseIcon className="h-5 w-5" /></button>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-cocoa text-white"><UserIcon className="h-6 w-6" /></span>
            {forgot ? (<>
              <h2 className="mt-4 text-2xl font-extrabold text-cocoa">Esqueci minha senha</h2>
              <p className="mt-1 text-sm text-cocoa/85">Informe o e-mail do seu cadastro. Enviaremos um link para criar uma nova senha.</p>
              <label className="mt-4 block text-[13px] font-semibold text-cocoa">E-mail
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="seu@email.com" className={`${input} mt-1.5 font-normal`} />
              </label>
              {msg && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{msg}</p>}
              {info && <p role="status" className="mt-2 text-xs font-medium text-cocoa">{info}</p>}
              <button type="button" onClick={() => void recover()} disabled={busy || !email} className="mt-4 h-12 w-full rounded-full bg-cocoa font-semibold text-white disabled:opacity-50">{busy ? "Enviando..." : "Enviar link"}</button>
              <button type="button" onClick={() => { setForgot(false); setMsg(""); setInfo(""); }} className="mt-3 w-full text-sm font-semibold text-cocoa underline underline-offset-4">Voltar para entrar</button>
            </>) : (<>
            <h2 className="mt-4 text-2xl font-extrabold text-cocoa">Entrar</h2>
            <p className="mt-1 text-sm text-cocoa/85">Clientes: use seu nome (como informou no cadastro) e, como senha, seu número de celular só com números, sem espaços (ex.: 85999999999).</p>
            <label className="mt-4 block text-[13px] font-semibold text-cocoa">Nome de usuário
              <input value={id} onChange={(e) => setId(/^[\d(]/.test(e.target.value) ? maskPhone(e.target.value) : e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="O nome que você cadastrou" className={`${input} mt-1.5 font-normal`} />
            </label>
            <label className="mt-3 block text-[13px] font-semibold text-cocoa">Senha
              <PasswordInput wrapperClassName="mt-1.5" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" placeholder="Seu celular, só números (85999999999)" className={`${input} font-normal`} />
            </label>
            <p className="mt-2 text-xs text-cocoa/80">Usuário: o nome que você colocou no cadastro (maiúsculas e minúsculas não importam). Senha: seu número de celular, sem espaços e sem pontuação.</p>
            {msg && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{msg}</p>}
            <button type="button" onClick={() => submit()} disabled={busy || !id || !pw} className="mt-4 h-12 w-full rounded-full bg-cocoa font-semibold text-white disabled:opacity-50">{busy ? "Entrando..." : "Entrar"}</button>
            <button type="button" onClick={() => { setForgot(true); setMsg(""); }} className="mt-3 w-full text-sm font-semibold text-cocoa underline underline-offset-4">Esqueci minha senha</button>
            <button type="button" onClick={onSignup} className="mt-3 w-full text-sm font-semibold text-cocoa underline underline-offset-4">Ainda não tenho cadastro</button>
            </>)}
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
