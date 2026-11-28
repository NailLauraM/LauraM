"use client";
import { type Agendamento, K, type Settings, defaultSettings, useList, useStore } from "@/lib/data";
import { onlyDigits } from "@/lib/auth";
import { useClients } from "./Clientes";
import { Card, Empty, Icon, Title } from "./ui";

export default function Fidelidade() {
  const [agenda] = useList<Agendamento>(K.agenda, []);
  const [clients] = useClients();
  const [s] = useStore<Settings>(K.settings, defaultSettings);
  const meta = Math.max(1, s.fidelidadeMeta);
  const stamps = (w: string) => agenda.filter((a) => a.fidelidade && a.pago === "total" && a.status !== "cancelado" && onlyDigits(a.clienteWhats) === onlyDigits(w)).length;
  return (
    <div>
      <Title sub={`Cada atendimento pago 100% em serviço que enquadra vira um selo. Meta: ${meta} selos (ajuste em Configurações).`}>Fidelidade</Title>
      {clients.length === 0 ? <Empty>Cada cliente cadastrada recebe um cartão fidelidade automaticamente.</Empty> : (
        <ul className="grid gap-3 sm:grid-cols-2">{clients.map((c) => { const n = Math.min(stamps(c.whatsapp), meta); const full = stamps(c.whatsapp) >= meta;
          return (<li key={c.whatsapp}><Card><div className="flex items-center justify-between gap-2"><p className="min-w-0 truncate font-bold text-cocoa">{c.nome}</p><span className="shrink-0 text-xs font-bold text-cocoa/85">{n}/{meta}</span></div>
            <div className="mt-3 flex flex-wrap gap-2">{Array.from({ length: meta }, (_, i) => (
              <span key={i} className={`grid h-9 w-9 place-items-center rounded-full ${i < n ? "bg-cocoa text-white" : "border border-dashed border-cocoa/30 text-cocoa/60"}`}><Icon name="star" className="h-4 w-4" /></span>))}</div>
            {full && <p className="mt-3 rounded-xl bg-beige/70 px-3 py-2 text-xs font-bold text-cocoa">Cartão completo! Hora de presentear.</p>}</Card></li>); })}</ul>)}
    </div>
  );
}
