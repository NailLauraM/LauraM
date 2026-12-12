"use client";
import { CoresLista } from "../CoresPreferidas";
import { lerCores } from "@/lib/cartela";
import { useState } from "react";
import { type Client, onlyDigits } from "@/lib/auth";
import { type Agendamento, K, brl, defaultSettings, fmtDate, useList, useStore, type Settings } from "@/lib/data";
import SignupModal from "../SignupModal";
import { Btn, Card, Empty, Icon, Sheet, Title, inp, useConfirm } from "./ui";

const ANAMNESE: Record<string, string> = {
  unhaEncravada: "Unha encravada", roerUnhas: "Hábito de roer unhas", retiraCuticula: "Retira cutícula", micoseAtual: "Micose ou fungo atual",
  jaTeveMicose: "Já teve micose ou fungo", sudorese: "Sudorese", descamacoes: "Descamações", estrias: "Estrias nas unhas", manchas: "Manchas",
  descolamento: "Descolamento", gestante: "Gestante", diabetes: "Diabetes", esportes: "Pratica esportes", medicamento: "Faz uso de medicamento",
  fumante: "Fumante", veracidade: "Confirma a veracidade das informações", cuidados: "Ciente dos cuidados orientados", fotos: "Autoriza fotos do antes e depois",
};

export const useClients = () => useList<Client>("laura:clientes", []);
const s = (v: unknown) => (typeof v === "string" ? v : "");

export default function Clientes() {
  const [clients, setClients] = useClients();
  const [agenda, setAgenda] = useList<Agendamento>(K.agenda, []);
  const [ask, confirmNode] = useConfirm();
  const [edit, setEdit] = useState<Client | null>(null);
  const [settings] = useStore<Settings>(K.settings, defaultSettings);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Client | null>(null);
  const [novo, setNovo] = useState(false);
  const list = clients.filter((c) => (c.nome + onlyDigits(c.whatsapp) + s(c.email)).toLowerCase().includes(q.toLowerCase().trim()) || (q && onlyDigits(c.whatsapp).includes(onlyDigits(q)) && onlyDigits(q).length > 2))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const hist = sel ? agenda.filter((a) => onlyDigits(a.clienteWhats) === onlyDigits(sel.whatsapp) && a.status !== "cancelado") : [];
  const an = (sel?.anamnese ?? {}) as Record<string, string>;
  const row = (l: string, v: string) => v ? <div className="flex justify-between gap-4 border-b border-cocoa/5 py-1.5 text-sm"><dt className="shrink-0 text-cocoa/75">{l}</dt><dd className="min-w-0 break-words text-right font-semibold text-cocoa">{v}</dd></div> : null;

  return (
    <div>
      <Title sub={`${clients.length} cliente(s) cadastrada(s)`} action={<Btn onClick={() => setNovo(true)}><Icon name="plus" className="h-4 w-4" />Cadastrar cliente</Btn>}>Clientes</Title>
      <input className={`${inp} mb-4`} placeholder="Buscar por nome, WhatsApp ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar cliente" />
      {list.length === 0 ? <Empty>{clients.length ? "Nenhuma cliente encontrada." : "Nenhuma cliente cadastrada ainda. Use \"Cadastrar cliente\" para incluir uma."}</Empty> : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {list.map((c) => (
            <li key={c.whatsapp}><button onClick={() => setSel(c)} className="w-full text-left"><Card className="transition hover:ring-cocoa/20">
              <p className="truncate font-bold text-cocoa">{c.nome}{c.perfil === "admin" && <span className="ml-2 rounded-full bg-beige/80 px-2 py-0.5 align-middle text-[10px] font-bold uppercase text-cocoa">ADM</span>}</p>
              <p className="truncate text-sm text-cocoa/80">{c.whatsapp} · {s(c.email)}</p>
            </Card></button></li>
          ))}
        </ul>
      )}

      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel?.nome ?? ""}
        footer={sel && <>
          <Btn kind="danger" onClick={() => ask({ title: `Excluir ${sel.nome} da base?`, text: "O cadastro e a anamnese serão apagados. Os atendimentos continuam no histórico da agenda. Esta ação não pode ser desfeita.", onYes: () => { setClients((l) => l.filter((c) => c.id !== sel.id)); setSel(null); } })}><Icon name="trash" className="h-4 w-4" />Excluir</Btn>
          <Btn kind="soft" className="flex-1" onClick={() => { setEdit(sel); setSel(null); }}>Editar</Btn>
          <a className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full bg-cocoa px-4 py-2 text-sm font-semibold text-white" target="_blank" rel="noopener noreferrer"
            href={`https://wa.me/55${onlyDigits(sel.whatsapp).replace(/^55/, "")}`}>WhatsApp</a></>}>
        {sel && <>
          <dl>
            {row("Cargo", sel.perfil === "admin" ? "Administradora" : "Cliente")}{row("WhatsApp", sel.whatsapp)}{row("E-mail", s(sel.email))}{row("Nascimento", fmtDate(s(sel.nascimento)))}
            {row("Instagram", sel.semInstagram ? "Não possui" : s(sel.instagram))}{row("Cores preferidas", s(sel.cores))}{lerCores(sel.coresCartela).length > 0 && <div className="flex items-center justify-between gap-4 border-b border-cocoa/5 py-1.5 text-sm"><dt className="shrink-0 text-cocoa/75">Cores da cartela</dt><dd><CoresLista cores={lerCores(sel.coresCartela)} /></dd></div>}{row("Profissão", s(sel.profissao))}
            {row("Como conheceu", s(sel.origem))}{row("Endereço", [sel.endereco, sel.bairro, sel.cidade, sel.estado].map(s).filter(Boolean).join(", "))}
          </dl>
          <h3 className="pt-2 text-sm font-bold text-cocoa">Anamnese</h3>
          {Object.keys(an).filter((k) => an[k]).length === 0 ? <p className="text-sm text-cocoa/75">Não preenchida.</p> : (
            <ul className="grid grid-cols-1 gap-1.5">
              {Object.entries(an).filter(([, v]) => v).map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-3 rounded-xl bg-sand/70 px-3 py-2 text-sm"><span className="min-w-0 text-cocoa">{ANAMNESE[k] ?? k}</span>
                  <span className={`shrink-0 rounded-full px-3 py-0.5 text-xs font-bold ${v === "sim" ? "badge-sim" : "badge-nao"}`}>{v === "sim" ? "Sim" : "Não"}</span></li>
              ))}
            </ul>
          )}
          {s(sel.medicamentoQual) && <p className="text-sm text-cocoa"><b>Medicamento:</b> {s(sel.medicamentoQual)}</p>}
          {s(sel.alergias) && <p className="text-sm text-cocoa"><b>Alergias:</b> {s(sel.alergias)}</p>}
          {s(sel.outras) && <p className="text-sm text-cocoa"><b>Outras informações:</b> {s(sel.outras)}</p>}
          <h3 className="pt-2 text-sm font-bold text-cocoa">Atendimentos ({hist.length})</h3>
          {hist.length === 0 ? <p className="text-sm text-cocoa/75">Nenhum atendimento ainda.</p> : (
            <ul className="space-y-1.5">{hist.sort((a, b) => b.data.localeCompare(a.data)).map((a) => (
              <li key={a.id} className="flex justify-between gap-3 rounded-xl bg-sand/70 px-3 py-2 text-sm text-cocoa"><span className="min-w-0 truncate">{fmtDate(a.data)} · {a.servicoNome}</span><span className="shrink-0 font-semibold">{brl(a.valor)}</span></li>))}</ul>
          )}
          
        </>}
      </Sheet>
      <SignupModal open={novo} onClose={() => setNovo(false)} adminMode />
      <SignupModal open={!!edit} edit={edit} onClose={() => setEdit(null)} adminMode
        onSaved={(old, c) => { setAgenda((l) => l.map((a) => onlyDigits(a.clienteWhats) === onlyDigits(old) ? { ...a, clienteWhats: c.whatsapp, clienteNome: c.nome } : a)); }} />
      {confirmNode}
    </div>
  );
}
