"use client";

import PasswordInput from "./PasswordInput";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { type Agendamento, K, totalSelos, brl, defaultSettings, fmtDate, todayISO, useList, useStore, type Settings } from "@/lib/data";
import { SESSION_EVENT, type Client, type Session, getSession, onlyDigits, refreshSession } from "@/lib/auth";
import ThemeToggle from "./ThemeToggle";
import FotoPerfil from "./FotoPerfil";
import UserMenu from "./UserMenu";
import { WhatsAppIcon } from "./Icons";
import CoresPreferidas from "./CoresPreferidas";
import { lerCores } from "@/lib/cartela";
import Footer from "./Footer";
import { Btn, Card, DateField, Empty, Field, Icon, SelosGrid, inp } from "./admin/ui";

const ABAS = [
  { id: "agendamentos", label: "Meus agendamentos", icon: "calendar" },
  { id: "fidelidade", label: "Cartão fidelidade", icon: "star" },
  { id: "configuracoes", label: "Configurações", icon: "gear" },
] as const;
type Aba = (typeof ABAS)[number]["id"];

export default function PainelCliente() {
  const [session, setS] = useState<Session | null | undefined>(undefined);
  const [aba, setAba] = useState<Aba>("agendamentos");

  useEffect(() => {
    const sync = () => setS(getSession());
    sync();
    window.addEventListener(SESSION_EVENT, sync);
    const h = () => { const a = location.hash.slice(1); if (ABAS.some((x) => x.id === a)) setAba(a as Aba); };
    h(); window.addEventListener("hashchange", h);
    return () => { window.removeEventListener(SESSION_EVENT, sync); window.removeEventListener("hashchange", h); };
  }, []);
  const ir = (a: Aba) => { setAba(a); history.replaceState(null, "", `#${a}`); window.scrollTo(0, 0); };

  if (session === undefined) return null;
  if (!session?.phone) {
    return (
      <main className="grid min-h-dvh place-items-center px-6 text-center">
        <div>
          <h1 className="text-2xl font-extrabold text-cocoa">Entre na sua conta</h1>
          <p className="mt-2 text-cocoa/85">Faça login com seu celular para ver seus agendamentos.</p>
          <Link href="/" className="mt-6 inline-block rounded-full bg-cocoa px-6 py-3 text-sm font-semibold text-white">Ir para o início</Link>
        </div>
      </main>
    );
  }

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <div className="pointer-events-none fixed -right-24 top-10 h-96 w-96 rounded-full bg-beige/60 blur-3xl" />
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-[#faf8f4]/80 px-4 py-2.5 backdrop-blur-xl">
        <Link href="/" aria-label="Voltar ao início do site" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cocoa text-white shadow-md"><Icon name="home" /></Link>
        <Link href="/" aria-label="Voltar ao início" className="cursor-pointer"><Image src="/images/logo.png" alt="Laura M. Nail Designer" width={118} height={58} className="logo-adapt h-auto w-20" /></Link>
        <div className="flex items-center gap-1.5"><ThemeToggle compact /><UserMenu session={session} /></div>
      </header>
      <main className="relative mx-auto w-full min-w-0 max-w-3xl px-4 pb-16 pt-4 sm:px-6">
        <nav aria-label="Minha conta" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] sm:-mx-6 sm:px-6 after:block after:w-2 after:shrink-0 after:content-['']">
          {ABAS.map((a) => (
            <button key={a.id} onClick={() => ir(a.id)} aria-current={aba === a.id ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${aba === a.id ? "bg-cocoa text-white shadow-md shadow-cocoa/20" : "bg-white/55 text-cocoa ring-1 ring-white/70"}`}>
              <Icon name={a.icon} className="h-4 w-4" />{a.label}
            </button>
          ))}
        </nav>
        {aba === "agendamentos" && <Agendamentos phone={session.phone} />}
        {aba === "fidelidade" && <Fidelidade phone={session.phone} />}
        {aba === "configuracoes" && <Configuracoes session={session} />}
      </main>
      <Footer className="mx-auto max-w-3xl" />
    </div>
  );
}

const STATUS: Record<string, string> = { agendado: "Agendado", concluido: "Concluído", cancelado: "Cancelado" };
const PAGO: Record<string, string> = { nao: "Pagamento pendente", sinal: "Sinal pago", total: "Pago" };

function useMeusAgendamentos(phone: string) {
  const [agenda] = useList<Agendamento>(K.agenda, []);
  // a API só entrega os detalhes dos agendamentos da própria cliente; o filtro abaixo cobre também a conta de administradora
  return useMemo(() => agenda.filter((a) => a.clienteWhats && onlyDigits(a.clienteWhats) === onlyDigits(phone)), [agenda, phone]);
}

function Agendamentos({ phone }: { phone: string }) {
  const meus = useMeusAgendamentos(phone);
  const hoje = todayISO();
  const [agora] = useState(() => Date.now());
  const prox = meus.filter((a) => a.status === "agendado" && a.data >= hoje && !(a.pago === "nao" && a.expira && Date.parse(a.expira) < agora)).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  const ids = new Set(prox.map((a) => a.id));
  const hist = meus.filter((a) => !ids.has(a.id)).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  const item = (a: Agendamento) => (
    <li key={a.id}><Card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="truncate font-bold text-cocoa">{a.servicoNome}</p>
          <p className="text-sm text-cocoa/80">{fmtDate(a.data)} às {a.hora}</p>
          {!!a.adicionaisNomes?.length && <p className="text-xs text-cocoa/70">+ {a.adicionaisNomes.join(", ")}</p>}</div>
        <div className="shrink-0 text-right"><p className="font-bold text-cocoa">{brl(a.valor)}</p>
          <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${a.status === "cancelado" ? "bg-rose-100 text-rose-800" : a.status === "concluido" ? "bg-sand text-cocoa" : "bg-beige/80 text-cocoa"}`}>{STATUS[a.status] ?? a.status}</span></div>
      </div>
      {a.status === "agendado" && <p className="mt-2 text-xs font-semibold text-cocoa/75">{PAGO[a.pago]}</p>}
    </Card></li>
  );
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold text-cocoa">Meus agendamentos</h1><p className="mt-0.5 text-sm text-cocoa/75">Seus horários marcados e o histórico de atendimentos.</p></div>
        <Link href="/agendar" className="inline-flex min-h-10 items-center rounded-full bg-cocoa px-5 text-sm font-semibold text-white shadow-md shadow-cocoa/20">Agendar horário</Link>
      </div>
      <div><h2 className="mb-2 text-sm font-bold text-cocoa">Próximos</h2>
        {prox.length ? <ul className="space-y-3">{prox.map(item)}</ul> : <Empty>Você não tem horários marcados. Que tal agendar o próximo?</Empty>}</div>
      <div><h2 className="mb-2 text-sm font-bold text-cocoa">Histórico</h2>
        {hist.length ? <ul className="space-y-3">{hist.map(item)}</ul> : <Empty>Seu histórico aparece aqui depois do primeiro atendimento.</Empty>}</div>
    </section>
  );
}

function Fidelidade({ phone }: { phone: string }) {
  const meus = useMeusAgendamentos(phone);
  const [cfg] = useStore<Settings>(K.settings, defaultSettings);
  const [clientes] = useList<Client>("laura:clientes", []);
  const meta = Math.max(1, cfg.fidelidadeMeta);
  const eu = clientes.find((c) => onlyDigits(String(c.whatsapp)) === onlyDigits(phone));
  const n = totalSelos(meus, eu?.selosAjuste, meta);
  const falta = meta - n;
  const phoneStudio = cfg.whatsapp.replace(/\D/g, "") || defaultSettings.whatsapp;
  const msg = cfg.whatsappMsgFidelidade?.trim() || defaultSettings.whatsappMsgFidelidade;
  const linkWhats = `https://api.whatsapp.com/send/?phone=${phoneStudio}&text=${encodeURIComponent(msg)}&type=phone_number&app_absent=0`;
  return (
    <section className="space-y-5">
      <div><h1 className="text-2xl font-extrabold text-cocoa">Cartão fidelidade</h1><p className="mt-0.5 text-sm text-cocoa/75">Cada atendimento pago em serviço participante vira um selo.</p></div>
      <Card className="!p-5">
        <div className="flex items-center justify-between"><p className="font-bold text-cocoa">Seus selos</p><span className="text-sm font-bold text-cocoa/85">{n}/{meta}</span></div>
        <SelosGrid meta={meta} n={n} />
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-sand"><div className="h-full rounded-full bg-cocoa transition-all" style={{ width: `${(n / meta) * 100}%` }} /></div>
        <p className="mt-3 rounded-xl bg-beige/70 px-3 py-2 text-sm font-semibold text-cocoa">{falta <= 0 ? "Cartão completo! Fale com a Laura para resgatar seu presente." : `Faltam ${falta} ${falta === 1 ? "selo" : "selos"} para completar o cartão.`}</p>
        {falta <= 0 && (
          <a href={linkWhats} target="_blank" rel="noopener noreferrer" className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#25d366] px-5 py-3 text-sm font-bold text-white shadow-sm transition active:scale-[0.98]">
            <WhatsAppIcon className="h-5 w-5" />Resgatar meu presente no WhatsApp
          </a>
        )}
      </Card>
    </section>
  );
}

type Cad = Record<string, unknown>;
const txt = (v: unknown) => (typeof v === "string" ? v : "");

function Configuracoes({ session }: { session: Session }) {
  const [cad, setCad] = useState<Cad | null>(null);
  const [temSenha, setTemSenha] = useState(true);
  const [nasc, setNasc] = useState("");
  const [f, setF] = useState<Record<string, string>>({});
  const [semInsta, setSemInsta] = useState(false);
  const [paleta, setPaleta] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ atual: "", nova: "", conf: "" });
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; t: string } | null>(null);

  useEffect(() => {
    fetch("/api/conta", { cache: "no-store", credentials: "same-origin" }).then((r) => r.json()).then((j) => {
      const c = j.cadastro as Cad | undefined; if (!c) return;
      setCad(c); setTemSenha(j.temSenha !== false); setSemInsta(!!c.semInstagram); setPaleta(lerCores(c.coresCartela));
      setF(Object.fromEntries(["nome", "email", "instagram", "cores", "profissao", "origem", "endereco", "bairro", "cidade", "estado", "alergias", "outras"].map((k) => [k, txt(c[k])])));
    }).catch(() => setMsg({ ok: false, t: "Não foi possível carregar seus dados." }));
  }, []);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function salvar() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/conta", { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ ...f, ...(nasc ? { nascimento: nasc } : {}), semInstagram: semInsta, coresCartela: paleta, anamnese: cad?.anamnese }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMsg({ ok: false, t: j.erro ?? "Não foi possível salvar." });
      else { setMsg({ ok: true, t: "Dados atualizados!" }); if (j.cadastro) setCad(j.cadastro as Cad); if (typeof j.temSenha === "boolean") setTemSenha(j.temSenha); setNasc(""); await refreshSession(); }
    } catch { setMsg({ ok: false, t: "Sem conexão. Nada foi salvo, tente novamente." }); }
    setBusy(false);
  }

  async function trocarSenha() {
    setPwMsg(null);
    if (pw.nova !== pw.conf) { setPwMsg({ ok: false, t: "A confirmação não é igual à nova senha." }); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/conta/senha", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ atual: pw.atual, nova: pw.nova }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setPwMsg({ ok: false, t: j.erro ?? "Não foi possível trocar a senha." });
      else { setTemSenha(true); setPwMsg({ ok: true, t: "Senha salva! Use o seu celular e essa senha no próximo acesso." }); setPw({ atual: "", nova: "", conf: "" }); }
    } catch { setPwMsg({ ok: false, t: "Sem conexão. Tente novamente." }); }
    setBusy(false);
  }

  const aviso = (m: { ok: boolean; t: string } | null) => m && <p role="status" className={`text-sm font-semibold ${m.ok ? "text-emerald-800" : "text-rose-700"}`}>{m.t}</p>;
  if (!cad) return <p className="text-sm text-cocoa/75">{msg?.t ?? "Carregando..."}</p>;

  return (
    <section className="space-y-5">
      <div><h1 className="text-2xl font-extrabold text-cocoa">Configurações</h1><p className="mt-0.5 text-sm text-cocoa/75">Sua foto, senha e dados de cadastro.</p></div>

      <FotoPerfil />

      <Card className="!p-5">
        <h2 className="mb-3 font-bold text-cocoa">Meus dados</h2>
        <div className="space-y-3">
          <Field label="Nome completo"><input className={inp} value={f.nome ?? ""} onChange={set("nome")} autoComplete="name" /></Field>
          <Field label="WhatsApp" hint="É o seu login. Para trocar o número, fale com a Laura."><input className={inp} value={txt(cad.whatsapp)} disabled /></Field>
          <Field label="E-mail"><input className={inp} type="email" value={f.email ?? ""} onChange={set("email")} autoComplete="email" /></Field>
          {cad.nascimento
            ? <Field label="Data de nascimento" hint="Para corrigir a data, fale com a Laura."><input className={inp} value={fmtDate(txt(cad.nascimento))} disabled /></Field>
            : <Field label="Data de nascimento" hint="Opcional. Se você ainda não tem senha, a data vira a sua senha de acesso (ddmmaaaa)."><DateField value={nasc} max={todayISO()} onChange={setNasc} /></Field>}
          <div>
            <Field label="@ do Instagram"><input className={inp} placeholder="@seuusuario" disabled={semInsta} value={f.instagram ?? ""} onChange={set("instagram")} /></Field>
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-cocoa/80"><input type="checkbox" className="h-4 w-4 accent-[#4a321e]" checked={semInsta} onChange={(e) => setSemInsta(e.target.checked)} />Não possuo Instagram</label>
          </div>
          <Field label="Cores preferidas"><CoresPreferidas inputClass={inp} value={paleta} onChange={setPaleta} legado={f.cores} /></Field>
          <Field label="Profissão"><input className={inp} value={f.profissao ?? ""} onChange={set("profissao")} /></Field>
          <Field label="Endereço"><input className={inp} value={f.endereco ?? ""} onChange={set("endereco")} autoComplete="street-address" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Bairro"><input className={inp} value={f.bairro ?? ""} onChange={set("bairro")} /></Field>
            <Field label="Cidade"><input className={inp} value={f.cidade ?? ""} onChange={set("cidade")} /></Field>
          </div>
          <div className="w-28"><Field label="Estado"><input className={inp} maxLength={2} value={f.estado ?? ""} onChange={(e) => setF((s) => ({ ...s, estado: e.target.value.toUpperCase() }))} /></Field></div>
          <Field label="Alergias a esmaltes, cosméticos ou outras substâncias"><textarea className={inp} rows={2} value={f.alergias ?? ""} onChange={set("alergias")} /></Field>
          <Field label="Outras informações importantes"><textarea className={inp} rows={2} value={f.outras ?? ""} onChange={set("outras")} /></Field>
          {aviso(msg)}
          <Btn onClick={salvar} disabled={busy} className="w-full">{busy ? "Salvando..." : "Salvar alterações"}</Btn>
        </div>
      </Card>

      <Card className="!p-5">
        <h2 className="mb-1 font-bold text-cocoa">Trocar senha</h2>
        <p className="mb-3 text-xs text-cocoa/75">{temSenha ? "Se você nunca trocou, sua senha atual é a data de nascimento (ddmmaaaa). A nova senha precisa ter no mínimo 4 caracteres." : "Você agendou só com nome e celular e ainda não tem senha. Crie uma (mínimo 4 caracteres) para entrar de qualquer aparelho com o seu celular."}</p>
        <div className="space-y-3">
          {temSenha && <Field label="Senha atual"><PasswordInput className={inp} autoComplete="current-password" value={pw.atual} onChange={(e) => setPw((s) => ({ ...s, atual: e.target.value }))} /></Field>}
          <Field label="Nova senha"><PasswordInput className={inp} autoComplete="new-password" value={pw.nova} onChange={(e) => setPw((s) => ({ ...s, nova: e.target.value }))} /></Field>
          <Field label="Confirmar nova senha"><PasswordInput className={inp} autoComplete="new-password" value={pw.conf} onChange={(e) => setPw((s) => ({ ...s, conf: e.target.value }))} /></Field>
          {aviso(pwMsg)}
          <Btn onClick={trocarSenha} disabled={busy || (temSenha && !pw.atual) || !pw.nova} className="w-full">{temSenha ? "Alterar senha" : "Criar senha"}</Btn>
        </div>
      </Card>
    </section>
  );
}
