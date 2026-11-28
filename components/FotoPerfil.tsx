"use client";

import { useEffect, useRef, useState } from "react";
import { type Session, SESSION_EVENT, getSession, refreshSession } from "@/lib/auth";
import CropFoto from "./CropFoto";
import { Avatar } from "./UserMenu";
import { Btn, Card } from "./admin/ui";

/** Troca/remoção da foto de perfil de quem está logado (cliente ou administradora). */
export default function FotoPerfil() {
  const [session, setS] = useState<Session | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [recorte, setRecorte] = useState<File | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const sync = () => setS(getSession());
    sync(); window.addEventListener(SESSION_EVENT, sync);
    return () => window.removeEventListener(SESSION_EVENT, sync);
  }, []);
  if (!session) return null;

  function escolher(e: React.ChangeEvent<HTMLInputElement>) {
    const arq = e.target.files?.[0]; e.target.value = "";
    if (!arq) return;
    if (!/^image\/(jpeg|png|webp)$/.test(arq.type) || arq.size > 15_000_000) { setMsg("Escolha uma imagem JPG, PNG ou WebP de até 15 MB."); return; }
    setMsg(""); setRecorte(arq);
  }
  async function enviar(dataUrl: string) {
    setRecorte(null); setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/conta/foto", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ dataUrl }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMsg(j.erro ?? "Não foi possível enviar a foto."); else await refreshSession();
    } catch { setMsg("Sem conexão. Tente novamente."); }
    setBusy(false);
  }
  async function remover() {
    setBusy(true); setMsg("");
    try { const r = await fetch("/api/conta/foto", { method: "DELETE", credentials: "same-origin" }); if (r.ok) await refreshSession(); else setMsg("Não foi possível remover a foto."); } catch { setMsg("Sem conexão."); }
    setBusy(false);
  }

  return (
    <Card className="!p-5">
      <h2 className="mb-3 font-bold text-cocoa">Foto de perfil</h2>
      <div className="flex items-center gap-4">
        <Avatar foto={session.foto} nome={session.name} className="h-20 w-20 text-2xl" />
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => file.current?.click()} disabled={busy}>{busy ? "Enviando..." : session.foto ? "Trocar foto" : "Adicionar foto"}</Btn>
          {session.foto && <Btn kind="soft" onClick={remover} disabled={busy}>Remover</Btn>}
        </div>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={escolher} />
        {recorte && <CropFoto arquivo={recorte} onCancel={() => setRecorte(null)} onDone={enviar} />}
      </div>
      {msg && <p role="alert" className="mt-2 text-sm font-semibold text-rose-700">{msg}</p>}
    </Card>
  );
}
