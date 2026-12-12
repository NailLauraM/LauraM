"use client";
import { useState } from "react";
import { onlyDigits } from "@/lib/auth";
import { MESES, todayISO } from "@/lib/data";
import { useClients } from "./Clientes";
import { Card, Empty, Title, inp } from "./ui";

// Texto da mensagem de parabéns (WhatsApp). Edite aqui para mudar o texto, o desconto ou a validade.
const DESCONTO = "10%";
const msgParabens = (nome: string) =>
  `🎂✨ *Parabéns, ${nome}!* ✨🎂\n\n` +
  `Hoje o dia é todo seu! 💖 A Laura M. Nail Designer te deseja um aniversário lindo, cheio de alegria e muitas conquistas. 🥳\n\n` +
  `🎁 *Seu presente:*\n` +
  `💅 Cupom de *${DESCONTO} OFF* em *1 serviço à sua escolha*!\n\n` +
  `📅 Me chame aqui para escolher o serviço e agendar o seu horário.\n\n` +
  `Com carinho, Laura 🤍`;

export default function Aniversariantes() {
  const [clients] = useClients();
  const [m, setM] = useState(+todayISO().slice(5, 7));
  const year = +todayISO().slice(0, 4);
  const list = clients.filter((c) => +String(c.nascimento ?? "").slice(5, 7) === m).sort((a, b) => String(a.nascimento).slice(8).localeCompare(String(b.nascimento).slice(8)));
  return (
    <div>
      <Title sub="Filtre por mês para presentear as clientes">Aniversariantes</Title>
      <select aria-label="Mês" className={`${inp} mb-4 max-w-xs`} value={m} onChange={(e) => setM(+e.target.value)}>{MESES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
      {list.length === 0 ? <Empty>Nenhuma aniversariante em {MESES[m - 1]}.</Empty> : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">{list.map((c) => {
          const nasc = String(c.nascimento); const dia = nasc.slice(8); const idade = year - +nasc.slice(0, 4);
          return (<li key={c.whatsapp}><Card className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-cocoa text-lg font-extrabold text-white">{dia}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-bold text-cocoa">{c.nome}</span><span className="block text-sm text-cocoa/75">Faz {idade} anos · {c.whatsapp}</span></span>
            <a className="shrink-0 rounded-full bg-sand px-3.5 py-2 text-xs font-semibold text-cocoa" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/55${onlyDigits(c.whatsapp).replace(/^55/, "")}?text=${encodeURIComponent(msgParabens(c.nome.split(" ")[0]))}`}>Parabenizar</a></Card></li>);
        })}</ul>)}
    </div>
  );
}
