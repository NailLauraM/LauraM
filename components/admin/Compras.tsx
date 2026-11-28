"use client";
import { useState } from "react";
import { type Compra, K, uid, useList } from "@/lib/data";
import { Btn, Card, Empty, Icon, Title, inp, useConfirm } from "./ui";

export default function Compras() {
  const [itens, setItens] = useList<Compra>(K.compras, []);
  const [ask, confirmNode] = useConfirm();
  const [t, setT] = useState("");
  const add = () => { if (t.trim()) { setItens((l) => [...l, { id: uid(), item: t.trim(), feito: false }]); setT(""); } };
  return (
    <div>
      <Title sub="Itens para comprar, para não esquecer">Compras</Title>
      <div className="mb-4 flex gap-2"><input className={inp} placeholder="Ex.: base fortalecedora" value={t} aria-label="Novo item" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} /><Btn onClick={add}><Icon name="plus" className="h-4 w-4" />Adicionar</Btn></div>
      {itens.length === 0 ? <Empty>Lista vazia.</Empty> : (
        <ul className="space-y-2">{[...itens].sort((a, b) => +a.feito - +b.feito).map((i) => (
          <li key={i.id}><Card className="flex items-center gap-3 py-3"><input type="checkbox" aria-label={`Comprado: ${i.item}`} className="h-5 w-5 shrink-0 accent-[#4a321e]" checked={i.feito} onChange={() => setItens((l) => l.map((x) => x.id === i.id ? { ...x, feito: !x.feito } : x))} />
            <span className={`min-w-0 flex-1 break-words ${i.feito ? "text-cocoa/65 line-through" : "font-semibold text-cocoa"}`}>{i.item}</span>
            <Btn kind="danger" onClick={() => ask({ title: `Excluir "${i.item}" da lista?`, onYes: () => setItens((l) => l.filter((x) => x.id !== i.id)) })}><Icon name="trash" className="h-4 w-4" /></Btn></Card></li>))}</ul>)}
      {confirmNode}
    </div>
  );
}
