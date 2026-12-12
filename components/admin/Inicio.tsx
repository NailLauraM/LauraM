"use client";
import { type Agendamento, type Compra, type Custo, K, MESES, brl, fmtDate, monthISO, todayISO, useList } from "@/lib/data";
import { useClients } from "./Clientes";
import { Card, Empty, Stat, Title } from "./ui";

export const recebido = (a: Agendamento) => a.status !== "cancelado" && (a.pago === "total" || a.status === "concluido");

export default function Inicio({ go }: { go: (t: string) => void }) {
  const [agenda] = useList<Agendamento>(K.agenda, []);
  const [custos] = useList<Custo>(K.custos, []);
  const [compras] = useList<Compra>(K.compras, []);
  const [clients] = useClients();
  const hoje = todayISO(); const mes = monthISO();
  const doMes = agenda.filter((a) => a.data.startsWith(mes) && a.status !== "cancelado");
  const fat = doMes.filter(recebido).reduce((t, a) => t + a.valor, 0);
  const prev = doMes.reduce((t, a) => t + a.valor, 0);
  const cust = custos.filter((c) => c.data.startsWith(mes)).reduce((t, c) => t + c.valor, 0);
  const agHoje = agenda.filter((a) => a.data === hoje && a.status !== "cancelado").sort((a, b) => a.hora.localeCompare(b.hora));
  const aniv = clients.filter((c) => String(c.nascimento ?? "").slice(5) === hoje.slice(5));
  const semPagto = agenda.filter((a) => a.status === "agendado" && a.pago === "nao" && a.data >= hoje);
  const comprasPend = compras.filter((c) => !c.feito);
  const alertas: { t: string; to: string }[] = [
    ...aniv.map((c) => ({ t: `Hoje é aniversário de ${c.nome}.`, to: "Aniversariantes" })),
    ...(semPagto.length ? [{ t: `${semPagto.length} agendamento(s) sem pagamento do sinal.`, to: "Agenda" }] : []),
    ...(comprasPend.length ? [{ t: `${comprasPend.length} item(ns) na lista de compras.`, to: "Compras" }] : []),
  ];

  return (
    <div className="space-y-6">
      <Title sub={`${MESES[+mes.slice(5) - 1]} de ${mes.slice(0, 4)}`}>Início</Title>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat dark label="Faturamento do mês" value={brl(fat)} sub="Atendimentos pagos/concluídos" />
        <Stat label="Previsão do mês" value={brl(prev)} sub="Todos os agendamentos" />
        <Stat label="Agendamentos" value={String(doMes.length)} sub="No mês" />
        <Stat label="Lucro do mês" value={brl(fat - cust)} sub={`Custos: ${brl(cust)}`} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section><h2 className="mb-2 text-base font-bold text-cocoa">Agenda de hoje</h2>
          {agHoje.length === 0 ? <Empty>Nenhum atendimento hoje.</Empty> : (
            <ul className="space-y-2">{agHoje.map((a) => (
              <li key={a.id}><Card className="flex items-center gap-3 py-3"><span className="grid h-10 w-14 shrink-0 place-items-center rounded-xl bg-cocoa text-sm font-bold text-white">{a.hora}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-bold text-cocoa">{a.clienteNome}</span><span className="block truncate text-xs text-cocoa/75">{a.servicoNome}</span></span>
                <span className="shrink-0 text-xs font-semibold text-cocoa/85">{a.status === "concluido" ? "Concluído" : brl(a.valor)}</span></Card></li>))}</ul>)}
        </section>
        <section><h2 className="mb-2 text-base font-bold text-cocoa">Alertas</h2>
          {alertas.length === 0 ? <Empty>Tudo em dia. Nenhum alerta.</Empty> : (
            <ul className="space-y-2">{alertas.map((a, i) => (
              <li key={i}><button onClick={() => go(a.to)} className="w-full text-left"><Card className="bg-beige/50 py-3 text-sm font-semibold text-cocoa">{a.t}</Card></button></li>))}</ul>)}
        </section>
      </div>
      <p className="text-xs text-cocoa/65">Hoje: {fmtDate(hoje)} · {clients.length} cliente(s) cadastrada(s)</p>
    </div>
  );
}
