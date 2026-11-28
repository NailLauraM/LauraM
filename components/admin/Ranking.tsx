"use client";
import { type Agendamento, K, brl, useList } from "@/lib/data";
import { onlyDigits } from "@/lib/auth";
import { recebido } from "./Inicio";
import { Card, Empty, Title } from "./ui";

export default function Ranking() {
  const [agenda] = useList<Agendamento>(K.agenda, []);
  const m = new Map<string, { nome: string; total: number; n: number }>();
  agenda.filter(recebido).forEach((a) => {
    const k = onlyDigits(a.clienteWhats) || a.clienteNome.toLowerCase();
    const c = m.get(k) ?? { nome: a.clienteNome, total: 0, n: 0 };
    c.total += a.valor; c.n += 1; m.set(k, c);
  });
  const top = [...m.values()].sort((a, b) => b.total - a.total).slice(0, 10);
  return (
    <div>
      <Title sub="As 10 clientes que mais gastaram (atendimentos pagos)">Ranking</Title>
      {top.length === 0 ? <Empty>O ranking aparece quando houver atendimentos pagos.</Empty> : (
        <ol className="space-y-2">{top.map((c, i) => (
          <li key={c.nome + i}><Card className="flex items-center gap-3 py-3"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-extrabold ${i === 0 ? "bg-cocoa text-white" : "bg-beige/70 text-cocoa"}`}>{i + 1}º</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-bold text-cocoa">{c.nome}</span><span className="text-xs text-cocoa/75">{c.n} atendimento(s)</span></span><b className="shrink-0 text-cocoa">{brl(c.total)}</b></Card></li>))}</ol>)}
    </div>
  );
}
