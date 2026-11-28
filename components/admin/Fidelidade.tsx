"use client";
import { useState } from "react";
import { type Agendamento, K, type Settings, defaultSettings, totalSelos, useList, useStore } from "@/lib/data";
import { onlyDigits } from "@/lib/auth";
import { refreshData } from "@/lib/data";
import { useClients } from "./Clientes";
import { Card, Empty, SelosGrid, Title } from "./ui";

export default function Fidelidade() {
  const [agenda] = useList<Agendamento>(K.agenda, []);
  const [clients] = useClients();
  const [s] = useStore<Settings>(K.settings, defaultSettings);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState("");
  const meta = Math.max(1, s.fidelidadeMeta);
  const doCliente = (w: string) => agenda.filter((a) => onlyDigits(a.clienteWhats) === onlyDigits(w));

  // A administradora define quantos selos a cliente tem; o servidor valida a permissão e grava o ajuste.
  async function definir(id: string, selos: number) {
    setErro(""); setBusy(id);
    try {
      const r = await fetch("/api/admin/selos", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ id, selos }) });
      if (!r.ok) setErro((await r.json().catch(() => ({}))).erro ?? "Não foi possível alterar os selos.");
      await refreshData("clientes");
    } catch { setErro("Sem conexão. Os selos não foram alterados."); }
    setBusy("");
  }

  return (
    <div>
      <Title sub={`Cada atendimento pago 100% em serviço que enquadra vira um selo. Meta: ${meta} selos (ajuste em Configurações). Toque em um selo para adicionar ou remover.`}>Fidelidade</Title>
      {erro && <p role="alert" className="mb-3 text-sm font-semibold text-rose-700">{erro}</p>}
      {clients.length === 0 ? <Empty>Cada cliente cadastrada recebe um cartão fidelidade automaticamente.</Empty> : (
        <ul className="grid gap-3 sm:grid-cols-2">{clients.map((c) => { const n = totalSelos(doCliente(c.whatsapp), c.selosAjuste, meta);
          return (<li key={c.whatsapp}><Card><div className="flex items-center justify-between gap-2"><p className="min-w-0 truncate font-bold text-cocoa">{c.nome}</p><span className="shrink-0 text-xs font-bold text-cocoa/85">{n}/{meta}</span></div>
            <div className={busy === c.id ? "pointer-events-none opacity-60" : ""}>
              <SelosGrid meta={meta} n={n} size="sm" onPick={(i) => definir(c.id, i < n ? i : i + 1)} />
            </div>
            <div className="mt-3 flex items-center justify-center gap-2">
              <button type="button" disabled={busy === c.id || n <= 0} onClick={() => definir(c.id, n - 1)} aria-label="Remover um selo" className="grid h-9 w-9 place-items-center rounded-full bg-sand text-lg font-bold text-cocoa disabled:opacity-30">−</button>
              <button type="button" disabled={busy === c.id || n >= meta} onClick={() => definir(c.id, n + 1)} aria-label="Adicionar um selo" className="grid h-9 w-9 place-items-center rounded-full bg-cocoa text-lg font-bold text-white disabled:opacity-30">+</button>
            </div>
            {n >= meta && <p className="mt-3 rounded-xl bg-beige/70 px-3 py-2 text-xs font-bold text-cocoa">Cartão completo! Hora de presentear.</p>}</Card></li>); })}</ul>)}
    </div>
  );
}
