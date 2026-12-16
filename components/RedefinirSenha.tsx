"use client";
import PasswordInput from "./PasswordInput";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { inp } from "./admin/ui";

export default function RedefinirSenha() {
  const token = useSyncExternalStore(() => () => {}, () => new URLSearchParams(window.location.search).get("token") ?? "", () => "");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);

  async function salvar() {
    setMsg("");
    if (senha !== senha2) { setMsg("As senhas não conferem."); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/auth/redefinir-senha", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, senha }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setOk(true); else setMsg(j.erro ?? "Não foi possível salvar.");
    } catch { setMsg("Sem conexão. Tente novamente."); }
    setBusy(false);
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-md rounded-3xl bg-white/60 p-6 shadow-sm ring-1 ring-white/70 backdrop-blur-xl">
        <h1 className="text-2xl font-extrabold text-cocoa">Criar nova senha</h1>
        {ok ? (
          <p className="mt-3 text-cocoa/85">Senha alterada com sucesso. Agora é só entrar com a nova senha.</p>
        ) : !token ? (
          <p className="mt-3 text-cocoa/85">Link inválido. Peça um novo em “Entrar” → “Esqueci minha senha”.</p>
        ) : (
          <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void salvar(); }}>
            <p className="text-sm text-cocoa/80">Escolha uma senha com no mínimo 4 caracteres.</p>
            <PasswordInput className={inp} autoComplete="new-password" placeholder="Nova senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
            <PasswordInput className={inp} autoComplete="new-password" placeholder="Repita a nova senha" value={senha2} onChange={(e) => setSenha2(e.target.value)} />
            {msg && <p role="alert" className="text-sm font-semibold text-rose-700">{msg}</p>}
            <button type="submit" disabled={busy || !senha} className="h-12 w-full rounded-full bg-cocoa font-semibold text-white disabled:opacity-50">{busy ? "Salvando..." : "Salvar nova senha"}</button>
          </form>
        )}
        <Link href="/" className="mt-5 inline-block text-sm font-semibold text-cocoa underline underline-offset-4">Voltar ao início</Link>
      </div>
    </main>
  );
}
