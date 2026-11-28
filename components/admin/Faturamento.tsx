"use client";
import { useState } from "react";
import { type Agendamento, type Custo, K, MESES, brl, fmtDate, monthISO, num, todayISO, uid, useList } from "@/lib/data";
import { recebido } from "./Inicio";
import { Btn, Card, Empty, Field, Icon, Sheet, Stat, Title, inp, useConfirm, DateField, MoneyInput } from "./ui";

export default function Faturamento() {
  const [agenda] = useList<Agendamento>(K.agenda, []);
  const [custos, setCustos] = useList<Custo>(K.custos, []);
  const [ask, confirmNode] = useConfirm();
  const [mes, setMes] = useState(monthISO());
  const [novo, setNovo] = useState<(Custo & { _v: string }) | null>(null);
  const fat = agenda.filter((a) => a.data.startsWith(mes) && recebido(a)).reduce((t, a) => t + a.valor, 0);
  const doMes = custos.filter((c) => c.data.startsWith(mes)).sort((a, b) => b.data.localeCompare(a.data));
  const fixo = doMes.filter((c) => c.tipo === "fixo").reduce((t, c) => t + c.valor, 0);
  const vari = doMes.filter((c) => c.tipo === "variavel").reduce((t, c) => t + c.valor, 0);
  const anos = [+mes.slice(0, 4) - 1, +mes.slice(0, 4), +mes.slice(0, 4) + 1];
  return (
    <div>
      <Title sub="Custos do studio e lucro do mês" action={<Btn onClick={() => setNovo({ id: uid(), descricao: "", valor: 0, tipo: "fixo", data: todayISO(), _v: "" })}><Icon name="plus" className="h-4 w-4" />Novo custo</Btn>}>Faturamento</Title>
      <div className="mb-4 grid max-w-sm grid-cols-2 gap-3">
        <select aria-label="Mês" className={inp} value={+mes.slice(5)} onChange={(e) => setMes(`${mes.slice(0, 4)}-${String(e.target.value).padStart(2, "0")}`)}>{MESES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
        <select aria-label="Ano" className={inp} value={+mes.slice(0, 4)} onChange={(e) => setMes(`${e.target.value}-${mes.slice(5)}`)}>{anos.map((a) => <option key={a}>{a}</option>)}</select>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat dark label="Faturamento" value={brl(fat)} /><Stat label="Custos fixos" value={brl(fixo)} /><Stat label="Custos variáveis" value={brl(vari)} /><Stat label="Lucro" value={brl(fat - fixo - vari)} />
      </div>
      <h2 className="mb-2 mt-6 text-base font-bold text-cocoa">Custos do mês</h2>
      {doMes.length === 0 ? <Empty>Nenhum custo lançado neste mês.</Empty> : (
        <ul className="space-y-2">{doMes.map((c) => (
          <li key={c.id}><Card className="flex items-center justify-between gap-3 py-3"><span className="min-w-0"><span className="block truncate font-bold text-cocoa">{c.descricao}</span>
            <span className="text-xs text-cocoa/75">{c.tipo === "fixo" ? "Fixo" : "Variável"} · {fmtDate(c.data)}</span></span>
            <span className="flex shrink-0 items-center gap-2"><b className="text-cocoa">{brl(c.valor)}</b><Btn kind="danger" onClick={() => ask({ title: `Excluir o custo "${c.descricao}"?`, onYes: () => setCustos((l) => l.filter((x) => x.id !== c.id)) })}><Icon name="trash" className="h-4 w-4" /></Btn></span></Card></li>))}</ul>)}
      <Sheet open={!!novo} onClose={() => setNovo(null)} title="Novo custo" footer={<><Btn kind="soft" className="flex-1" onClick={() => setNovo(null)}>Cancelar</Btn>
        <Btn className="flex-1" onClick={() => { if (novo && novo.descricao.trim() && num(novo._v) > 0) { const { _v, ...c } = novo; setCustos((l) => [...l, { ...c, valor: num(_v) }]); setNovo(null); } }}>Salvar</Btn></>}>
        {novo && <>
          <Field label="Descrição *"><input className={inp} placeholder="Ex.: aluguel, esmaltes" value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Valor (R$) *"><MoneyInput value={novo._v} onChange={(v) => setNovo({ ...novo, _v: v })} /></Field>
            <Field label="Data"><DateField value={novo.data} onChange={(v) => v && setNovo({ ...novo, data: v })} /></Field></div>
          <Field label="Tipo"><select className={inp} value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value as Custo["tipo"] })}><option value="fixo">Fixo</option><option value="variavel">Variável</option></select></Field>
        </>}
      </Sheet>
      {confirmNode}
    </div>
  );
}
