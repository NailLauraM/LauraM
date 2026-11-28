"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { inp } from "./admin/ui";

// Primeiro acesso: define a senha da administradora (uma única vez), com o código de configuração.
export default function SetupAdmin() {
  const [estado, setEstado] = useState<"carregando" | "livre" | "definida" | "indisponivel">("carregando");
  const [codigo, setCodigo] = useState("");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);

  useEffect(() => {
    fetch("/api/auth/admin-setup", { cache: "no-store" }).then((r) => r.json())
      .then((j) => setEstado(!j.disponivel ? "indisponivel" : j.definida ? "definida" : "livre")).catch(() => setEstado("indisponivel"));
  }, []);

  async function salvar() {
    setMsg("");
    if (senha !== senha2) { setMsg("As senhas não conferem."); return; }
    const r = await fetch("/api/auth/admin-setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo, senha }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setOk(true); setEstado("definida"); } else setMsg(j.erro ?? "Não foi possível salvar.");
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-md rounded-3xl bg-white/60 p-6 shadow-sm ring-1 ring-white/70 backdrop-blur-xl">
        <h1 className="text-2xl font-extrabold text-cocoa">Senha da administradora</h1>
        {estado === "carregando" && <p className="mt-3 text-cocoa/80">Carregando...</p>}
        {estado === "indisponivel" && <p className="mt-3 text-cocoa/80">Serviço ainda não configurado no servidor.</p>}
        {estado === "definida" && <p className="mt-3 text-cocoa/85">{ok ? "Senha definida com sucesso." : "A senha já foi definida."} Entre pela tela inicial, em “Entrar”, com o usuário <b>Laura</b>.</p>}
        {estado === "livre" && (
          <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); void salvar(); }}>
            <p className="text-sm text-cocoa/80">Crie a senha de acesso ao painel. Use no mínimo 10 caracteres, com maiúscula, minúscula e número. Guarde em um gerenciador de senhas.</p>
            <input className={inp} type="password" autoComplete="off" placeholder="Código de configuração" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            <input className={inp} type="password" autoComplete="new-password" placeholder="Nova senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
            <input className={inp} type="password" autoComplete="new-password" placeholder="Repita a nova senha" value={senha2} onChange={(e) => setSenha2(e.target.value)} />
            {msg && <p role="alert" className="text-sm font-semibold text-rose-700">{msg}</p>}
            <button type="submit" className="h-12 w-full rounded-full bg-cocoa font-semibold text-white">Definir senha</button>
          </form>
        )}
        <Link href="/" className="mt-5 inline-block text-sm font-semibold text-cocoa underline underline-offset-4">Voltar ao início</Link>
      </div>
    </main>
  );
}
