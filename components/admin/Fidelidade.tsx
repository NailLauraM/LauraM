"use client";
import { useState } from "react";
import { type Agendamento, K, type Settings, defaultSettings, totalSelos, useList, useStore } from "@/lib/data";
import { onlyDigits } from "@/lib/auth";
import { refreshData } from "@/lib/data";
import { useClients } from "./Clientes";
import { Card, Empty, SelosGrid, Title } from "./ui";

const POR_PAG = 3;

/** Link do WhatsApp da cliente com o aviso de que o cartão fidelidade foi completado. */
function avisoWhats(nome: string, whats: string, meta: number) {
  let n = onlyDigits(whats);
  if (n.length <= 11) n = "55" + n;
  const msg = `Olá, ${nome.split(" ")[0]}! 💅 Você completou seu cartão fidelidade (${meta} selos) e ganhou uma manutenção gratuita! Me chame aqui para agendarmos o seu horário.`;
  return `https://api.whatsapp.com/send/?phone=${n}&text=${encodeURIComponent(msg)}&type=phone_number&app_absent=0`;
}

export default function Fidelidade() {
  const [agenda] = useList<Agendamento>(K.agenda, []);
  const [clients] = useClients();
  const [s] = useStore<Settings>(K.settings, defaultSettings);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState("");
  const meta = Math.max(1, s.fidelidadeMeta);
  const [filtro, setFiltro] = useState<"todos" | "completos">("todos");
  const [pag, setPag] = useState(0);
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

  const cartoes = clients.map((c) => ({ c, n: totalSelos(doCliente(c.whatsapp), c.selosAjuste, meta) }));
  const completos = cartoes.filter((x) => x.n >= meta).length;
  const lista = filtro === "completos" ? cartoes.filter((x) => x.n >= meta) : cartoes;
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAG));
  const pagAtual = Math.min(pag, paginas - 1);
  const visiveis = lista.slice(pagAtual * POR_PAG, pagAtual * POR_PAG + POR_PAG);
  const aba = (f: "todos" | "completos", rotulo: string) => (
    <button type="button" onClick={() => { setFiltro(f); setPag(0); }} aria-pressed={filtro === f}
      className={`rounded-full px-4 py-2 text-sm font-semibold transition ${filtro === f ? "bg-cocoa text-white" : "bg-white/70 text-cocoa"}`}>{rotulo}</button>
  );

  return (
    <div>
      <Title sub={`Cada atendimento pago 100% em serviço que enquadra vira um selo. Meta: ${meta} selos (ajuste em Configurações). Toque em um selo para adicionar ou remover.`}>Fidelidade</Title>
      {erro && <p role="alert" className="mb-3 text-sm font-semibold text-rose-700">{erro}</p>}
      {clients.length === 0 ? <Empty>Cada cliente cadastrada recebe um cartão fidelidade automaticamente.</Empty> : (<>
        <div className="mb-3 flex flex-wrap gap-2">{aba("todos", `Todos (${cartoes.length})`)}{aba("completos", `Completos (${completos})`)}</div>
        {lista.length === 0 ? <Empty>Nenhum cartão completo ainda.</Empty> : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{visiveis.map(({ c, n }) => { const completo = n >= meta;
          return (<li key={c.whatsapp}><Card className={completo ? "!bg-beige !ring-2 !ring-cocoa/40" : ""}><div className="flex items-center justify-between gap-2"><p className="min-w-0 truncate font-bold text-cocoa">{c.nome}</p><span className="shrink-0 text-xs font-bold text-cocoa/85">{n}/{meta}</span></div>
            <div className={busy === c.id ? "pointer-events-none opacity-60" : ""}>
              <SelosGrid meta={meta} n={n} size="sm" onPick={(i) => definir(c.id, i < n ? i : i + 1)} />
            </div>
            <div className="mt-3 flex items-center justify-center gap-2">
              <button type="button" disabled={busy === c.id || n <= 0} onClick={() => definir(c.id, n - 1)} aria-label="Remover um selo" className="grid h-9 w-9 place-items-center rounded-full bg-sand text-lg font-bold text-cocoa disabled:opacity-30">−</button>
              <button type="button" disabled={busy === c.id || n >= meta} onClick={() => definir(c.id, n + 1)} aria-label="Adicionar um selo" className="grid h-9 w-9 place-items-center rounded-full bg-cocoa text-lg font-bold text-white disabled:opacity-30">+</button>
            </div>
            {completo && <a href={avisoWhats(c.nome, c.whatsapp, meta)} target="_blank" rel="noopener noreferrer" className="mt-3 block rounded-xl bg-cocoa px-3 py-2 text-center text-xs font-bold text-white">Cartão completo! Toque para avisar {c.nome.split(" ")[0]} no WhatsApp.</a>}</Card></li>); })}</ul>)}
        {paginas > 1 && (
          <nav aria-label="Paginação" className="mt-4 flex items-center justify-center gap-3">
            <button type="button" disabled={pagAtual === 0} onClick={() => setPag(pagAtual - 1)} className="rounded-full bg-white/70 px-4 py-2 text-sm font-semibold text-cocoa disabled:opacity-30">Anterior</button>
            <span className="text-sm font-bold text-cocoa/85">{pagAtual + 1} de {paginas}</span>
            <button type="button" disabled={pagAtual >= paginas - 1} onClick={() => setPag(pagAtual + 1)} className="rounded-full bg-cocoa px-4 py-2 text-sm font-semibold text-white disabled:opacity-30">Próxima</button>
          </nav>)}
      </>)}
    </div>
  );
}
