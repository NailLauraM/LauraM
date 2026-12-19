"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { AnimatePresence, motion } from "framer-motion";
import { type Session, SESSION_EVENT, getSession, setSession } from "@/lib/auth";
import { fmtDur, maskPhone } from "@/lib/mask";
import { gerarComprovante } from "@/lib/comprovante";
import { refreshData } from "@/lib/data";
import {
  type Adicional, type Agendamento, type Bloqueio, type Servico, type Settings, DIAS, K, MESES, horariosDoDia, addDays, brl, precoFinal, temPromo, ordenarServicos, defaultAdicionais, defaultServicos, defaultSettings,
  dow, fmtDate, slotsDoDia, todayISO, uid, useList, useSiteLinks, useStore,
} from "@/lib/data";
import { Btn, Icon, Sheet, inp } from "./admin/ui";
import { InstagramIcon, WhatsAppIcon } from "./Icons";
import LoginModal from "./LoginModal";
import NailShape from "./NailShape";
import SuccessCheck from "./SuccessCheck";
import ThemeToggle from "./ThemeToggle";
import Footer from "./Footer";

type PixInfo = { copiaECola?: string; qrBase64?: string; simulado?: boolean; indisponivel?: boolean; sinal: number; expira?: string; textoQr?: string; pixContingencia?: string };

const FORMATOS = [
  { id: "quadrada", nome: "Quadrada" }, { id: "almond", nome: "Almond" }, { id: "stiletto", nome: "Stiletto" },
];
const TAMANHOS = ["Decidir no atendimento", "Curto", "Médio", "Longo", "Extra longo"];
const STEPS = ["Serviço", "Data e horário", "Formato da unha", "Tamanho", "Observações"];

const card = "rounded-3xl bg-white/55 ring-1 ring-white/70 backdrop-blur-xl shadow-sm";

function useSession() {
  const [s, setS] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const sync = () => setS(getSession());
    sync();
    window.addEventListener(SESSION_EVENT, sync);
    return () => window.removeEventListener(SESSION_EVENT, sync);
  }, []);
  return s;
}

function Calendar({ value, onPick, isAvailable }: { value: string; onPick: (d: string) => void; isAvailable: (d: string) => boolean }) {
  const hoje = todayISO();
  const [mes, setMes] = useState((value || hoje).slice(0, 7));
  const first = mes + "-01";
  const start = addDays(first, -dow(first));
  const mesesAdiante = (+mes.slice(0, 4) - +hoje.slice(0, 4)) * 12 + +mes.slice(5) - +hoje.slice(5, 7);
  const shift = (n: number) => { const d = new Date(first + "T12:00:00"); d.setMonth(d.getMonth() + n); setMes(d.toLocaleDateString("sv-SE").slice(0, 7)); };
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="Mês anterior" disabled={mesesAdiante <= 0} onClick={() => shift(-1)} className="grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa disabled:opacity-30"><Icon name="left" /></button>
        <p className="text-base font-bold text-cocoa">{MESES[+mes.slice(5) - 1]} de {mes.slice(0, 4)}</p>
        <button type="button" aria-label="Próximo mês" disabled={mesesAdiante >= 5} onClick={() => shift(1)} className="grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa disabled:opacity-30"><Icon name="right" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-cocoa/70">{DIAS.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: 42 }, (_, i) => addDays(start, i)).map((d) => {
          const inMes = d.slice(0, 7) === mes; const ok = inMes && isAvailable(d); const sel = d === value;
          return (
            <button key={d} type="button" disabled={!ok} onClick={() => onPick(d)} aria-label={`${fmtDate(d)}${ok ? "" : " indisponível"}`}
              className={`aspect-square min-w-0 rounded-xl text-sm font-semibold transition ${!inMes ? "invisible" : sel ? "bg-cocoa text-white shadow-md" : ok ? "bg-white/80 text-cocoa hover:bg-beige/60" : "indisp"}`}>
              {d.slice(8)}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-cocoa/70">Dias em cinza estão indisponíveis.</p>
    </div>
  );
}

export default function Agendar() {
  const session = useSession();
  const [servicos] = useList<Servico>(K.servicos, defaultServicos);
  const [adicionais] = useList<Adicional>(K.adicionais, defaultAdicionais);
  const [agenda] = useList<Agendamento>(K.agenda, []);
  const [bloqueios] = useList<Bloqueio>(K.bloqueios, []);
  const [settings] = useStore<Settings>(K.settings, defaultSettings);
    const site = useSiteLinks();

  const [phase, setPhase] = useState<"wizard" | "pay" | "done" | "expired">("wizard");
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [servicoId, setServicoId] = useState("");
  const [ads, setAds] = useState<string[]>([]);
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [formato, setFormato] = useState("");
  const [tamanho, setTamanho] = useState("");
  const [obs, setObs] = useState("");
  const [appt, setAppt] = useState<Agendamento | null>(null);
  const [pix, setPix] = useState<PixInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [adOpen, setAdOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [login, setLogin] = useState(false);
  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  const [err, setErr] = useState("");
  const [now, setNow] = useState(0);
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState("");

  const ativos = ordenarServicos(servicos.filter((s) => s.ativo));
  const sv = servicos.find((s) => s.id === servicoId);
  const adsSel = adicionais.filter((a) => ads.includes(a.id));
  const dur = (sv?.duracao ?? 0) + adsSel.reduce((t, a) => t + a.duracao, 0);
  const total = (sv ? precoFinal(sv) : 0) + adsSel.reduce((t, a) => t + a.preco, 0);
  const validade = Math.max(30, settings.validadeMin);
  const sinalDe = (v: number) => Math.round((settings.sinalTipo === "percentual" ? v * settings.sinalValor : Math.min(settings.sinalValor, v) * 100)) / 100;


  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  // acompanha o pagamento: o servidor confere no Mercado Pago e libera a tela final
  useEffect(() => {
    if (phase !== "pay" || !appt) return;
    const t = setInterval(async () => {
      try {
        const j = await (await fetch(`/api/pix/status?id=${appt.id}`, { cache: "no-store", credentials: "same-origin" })).json();
        if (j.pago) { setPhase("done"); window.scrollTo(0, 0); } else if (j.expirou) setPhase("expired");
      } catch {}
    }, 4000);
    return () => clearInterval(t);
  }, [phase, appt]);

  const livres = useMemo(() => (data && dur ? slotsDoDia(data, dur, agenda, bloqueios, undefined, settings) : []), [data, dur, agenda, bloqueios, settings]);
  const diaLivre = (d: string) => d >= todayISO() && dur > 0 && slotsDoDia(d, dur, agenda, bloqueios, undefined, settings).length > 0;

  const payload = pix?.copiaECola ?? "";
  useEffect(() => {
    if (!payload || pix?.qrBase64) { setQr(pix?.qrBase64 ? `data:image/png;base64,${pix.qrBase64}` : ""); return; }
    QRCode.toDataURL(payload, { margin: 1, width: 260, color: { dark: "#2c1d10", light: "#ffffff" } }).then(setQr).catch(() => setQr(""));
  }, [payload, pix]);

  const go = (n: number) => { setDir(n > step ? 1 : -1); setStep(n); setErr(""); window.scrollTo(0, 0); };
  const valid = [!!sv, !!data && !!hora, !!formato, !!tamanho, true][step];

  async function confirmar() {
    if (!sv || !data || !hora || busy) return;
    if (!session) {
      if (nome.trim().length < 2) { setErr("Informe seu nome."); return; }
      if (celular.replace(/\D/g, "").length < 10) { setErr("Informe seu celular com DDD."); return; }
    }
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/agenda/reservar", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
        body: JSON.stringify({ servicoId: sv.id, adicionais: ads, data, hora, formato, tamanho, obs: obs.trim(), ...(session ? {} : { nome: nome.trim(), celular }) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.erro ?? "Não foi possível reservar. Tente novamente.");
        if (r.status === 409) { setHora(""); void refreshData("agenda"); go(1); }
        return;
      }
      if (j.session) setSession(j.session as Session);
      setAppt(j.agendamento as Agendamento);
      const p = await fetch("/api/pix/criar", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ id: j.agendamento.id }) });
      const pj = await p.json().catch(() => ({}));
      if (!p.ok) { setErr(pj.erro ?? "Reserva feita, mas o Pix não pôde ser gerado. Fale com o Studio pelo WhatsApp."); }
      setPix(p.ok ? (pj as PixInfo) : null);
      setPhase("pay"); window.scrollTo(0, 0);
    } catch { setErr("Sem conexão. Tente novamente."); } finally { setBusy(false); }
  }

  const restante = pix?.expira ?? appt?.expira ? Math.max(0, Math.floor((Date.parse(String(pix?.expira ?? appt?.expira)) - now) / 1000)) : 0;
  const mmss = `${String(Math.floor(restante / 60)).padStart(2, "0")}:${String(restante % 60).padStart(2, "0")}`;
  const phoneStudio = settings.whatsapp.replace(/\D/g, "") || defaultSettings.whatsapp;
  const wa = (msg: string) => `https://api.whatsapp.com/send/?phone=${phoneStudio}&text=${encodeURIComponent(msg).replace(/!/g, "%21")}&type=phone_number&app_absent=0`;

  async function copiar() {
    try { await navigator.clipboard.writeText(payload); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch {
      const el = document.getElementById("pix-copia") as HTMLTextAreaElement | null; el?.select(); setCopied(true); setTimeout(() => setCopied(false), 2500);
    }
  }
  // Cria a imagem do comprovante e abre o compartilhamento (celular) ou baixa a imagem e abre o WhatsApp (computador).
  async function enviarComprovante() {
    if (!appt) return;
    const texto = `Olá! Segue o comprovante do sinal do meu agendamento de ${appt.servicoNome} em ${fmtDate(appt.data)} às ${appt.hora}. Nome: ${appt.clienteNome}.`;
    try {
      const blob = await gerarComprovante({
        servico: appt.servicoNome, data: fmtDate(appt.data), hora: appt.hora, cliente: appt.clienteNome,
        valorSinal: brl(pix?.sinal ?? sinalDe(appt.valor)),
        pagoEm: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }),
        codigo: appt.id.slice(-8).toUpperCase(),
      });
      const file = new File([blob], "comprovante-laura-m.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: texto }); return; }
      const url = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { if ((e as Error)?.name === "AbortError") return; }
    window.open(wa(texto + " (a imagem do comprovante foi salva no seu aparelho, é só anexar aqui)"), "_blank", "noopener");
  }
  async function simularPagamento() {
    if (!appt) return;
    await fetch("/api/pix/simular", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ id: appt.id }) });
    setPhase("done"); window.scrollTo(0, 0);
  }

  const shell = (children: React.ReactNode, header = true) => (
    <main className="relative min-h-dvh overflow-x-hidden pb-28">
      <div className="pointer-events-none fixed -left-24 top-10 h-80 w-80 rounded-full bg-beige/50 blur-3xl" />
      <div className="pointer-events-none fixed -right-24 bottom-20 h-96 w-96 rounded-full bg-sand blur-3xl" />
      {header && (
        <header className="sticky top-0 z-30 border-b border-white/40 bg-[#faf8f4]/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2.5">
            <Link href="/" aria-label="Voltar ao início do site" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cocoa text-white shadow-md"><Icon name="home" /></Link>
            <div className="min-w-0 text-center"><p className="truncate text-base font-extrabold text-cocoa">Agendar atendimento</p>
              {phase === "wizard" && <p className="text-xs font-semibold text-cocoa/70">Passo {step + 1} de {STEPS.length} · {STEPS[step]}</p>}</div>
            <ThemeToggle compact />
          </div>
          {phase === "wizard" && <div className="mx-auto h-1 max-w-2xl overflow-hidden rounded-full bg-cocoa/10"><motion.div className="h-full rounded-full bg-cocoa" animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ duration: 0.5, ease: "easeOut" }} /></div>}
        </header>
      )}
      <div className="relative mx-auto w-full max-w-2xl px-4 pt-5">{children}</div>
      <Footer className="mt-6" />
    </main>
  );

  if (session === undefined) return null;

  // ---- pagamento ----
  if (phase === "pay" && appt) {
    const sinal = pix?.sinal ?? sinalDe(appt.valor);
    return shell(
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className={`${card} p-5 text-center`}>
        <h1 className="text-2xl font-extrabold text-cocoa">Finalizar pagamento</h1>
        <p className="mt-1 text-sm text-cocoa/80">Sinal de {settings.sinalTipo === "percentual" ? `${settings.sinalValor}%` : "reserva"} para garantir seu horário</p>
        <p className="mt-3 text-4xl font-extrabold text-cocoa">{brl(sinal)}</p>
        <p className="text-xs text-cocoa/70">Valor do serviço: {brl(appt.valor)} · {appt.servicoNome} · {fmtDate(appt.data)} às {appt.hora}</p>
        <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full bg-beige/60 px-4 py-2 text-sm font-bold text-cocoa"><Icon name="lock" className="h-4 w-4" />Expira em {mmss}</div>
        {pix?.copiaECola ? (<>
          <div className="mx-auto mt-4 grid w-56 place-items-center rounded-2xl bg-white p-3 shadow-md">{qr ? <img src={qr} alt={pix.simulado ? "QR Code Pix (simulado)" : "QR Code Pix"} className="h-full w-full" /> : <div className="h-48 w-48" />}</div>
          <p className="mt-2 text-xs font-semibold text-cocoa/70">QR Code Pix</p>
          <p className="mx-auto mt-3 max-w-sm text-sm text-cocoa/85">{(pix.textoQr ?? settings.textoQr).replace("{valor}", brl(sinal))}</p>
          <p className="mt-4 text-left text-[13px] font-semibold text-cocoa">Pix copia e cola</p>
          <textarea id="pix-copia" readOnly rows={3} value={payload} className={`${inp} mt-1.5 resize-none break-all font-mono !text-xs`} />
          <Btn className="mt-3 w-full" onClick={copiar}>{copied ? "Código copiado!" : "Copiar código Pix"}</Btn>
          <p className="mt-3 text-xs text-cocoa/75">Assim que o pagamento for confirmado, esta tela avança sozinha.</p>
        </>) : (
          <div className="mt-4 rounded-2xl border border-beige bg-beige/40 p-4 text-sm text-cocoa">
            Seu horário está reservado por {validade} minutos, mas o Pix não pôde ser gerado agora. Fale com o Studio pelo WhatsApp para concluir o pagamento.
            <a href={site.whatsapp} target="_blank" rel="noopener noreferrer" className="mt-3 flex h-12 items-center justify-center gap-2 rounded-full bg-cocoa font-semibold text-white"><WhatsAppIcon className="h-5 w-5" />Falar no WhatsApp</a>
          </div>
        )}
        {(pix?.pixContingencia ?? settings.pixContingencia) && <p className="mt-3 text-xs text-cocoa/80">Se o QR Code falhar, use a chave Pix: <b>{pix?.pixContingencia ?? settings.pixContingencia}</b></p>}
        {pix?.simulado && (<>
          <div className="mt-5 rounded-2xl border border-dashed border-cocoa/30 bg-beige/30 p-3 text-left text-xs leading-relaxed text-cocoa/85"><b>Modo demonstração:</b> este QR Code e este código são simulados e não podem ser pagos.</div>
          <Btn kind="soft" className="mt-3 w-full" onClick={simularPagamento}>Simular pagamento confirmado (demonstração)</Btn>
        </>)}
      </motion.div>
    );
  }
  if (phase === "expired") {
    return shell(
      <div className={`${card} mt-6 p-6 text-center`}>
        <h1 className="text-2xl font-extrabold text-cocoa">O prazo do Pix terminou</h1>
        <p className="mt-2 text-sm text-cocoa/80">O horário foi liberado. Você pode escolher um novo horário.</p>
        <Btn className="mt-5 w-full" onClick={() => { setPhase("wizard"); setStep(1); setHora(""); }}>Escolher outro horário</Btn>
      </div>
    );
  }
  if (phase === "done" && appt) {
    return shell(
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className={`${card} p-6 text-center`}>
        <SuccessCheck />
        <h1 className="mt-4 text-2xl font-extrabold text-cocoa">Obrigado, seu pagamento foi confirmado!</h1>
        <p className="mt-2 text-sm text-cocoa/80">Seu horário está reservado: <b>{appt.servicoNome}</b>, {fmtDate(appt.data)} às {appt.hora}.</p>
        <div className="mt-5 space-y-3">
          <button type="button" onClick={enviarComprovante}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-cocoa text-[15px] font-semibold text-white shadow-lg shadow-ink/20"><Icon name="check" className="h-5 w-5" />Enviar comprovante</button>
          <Link href="/cliente" className="flex h-14 items-center justify-center gap-2 rounded-full bg-sand text-[15px] font-semibold text-cocoa"><Icon name="calendar" className="h-5 w-5" />Meus agendamentos</Link>
          <a href={site.whatsapp} target="_blank" rel="noopener noreferrer" className="flex h-14 items-center justify-center gap-2 rounded-full bg-sand text-[15px] font-semibold text-cocoa"><WhatsAppIcon className="h-5 w-5" />Fale conosco no WhatsApp</a>
          <a href={site.instagram} target="_blank" rel="noopener noreferrer" className="flex h-14 items-center justify-center gap-2 rounded-full bg-sand text-[15px] font-semibold text-cocoa"><InstagramIcon className="h-5 w-5" />Instagram</a>
          <Link href="/" className="block pt-1 text-sm font-semibold text-cocoa underline underline-offset-4">Voltar ao início</Link>
        </div>
      </motion.div>
    );
  }

  // ---- passo a passo ----
  const stepBody = [
    // 0: serviço
    <div key="s0" className="space-y-3">
      <h1 className="text-xl font-extrabold text-cocoa">Escolha o serviço desejado</h1>
      {ativos.length === 0 && <p className={`${card} p-4 text-sm text-cocoa/80`}>Nenhum serviço disponível no momento.</p>}
      {ativos.map((s) => {
        const sel = s.id === servicoId;
        return (
          <div key={s.id} role="radio" aria-checked={sel} tabIndex={0} onClick={() => { setServicoId(s.id); if (s.id !== servicoId) { setHora(""); setAds([]); } }} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setServicoId(s.id)}
            className={`${card} cursor-pointer p-4 transition ${sel ? "!ring-2 !ring-cocoa" : "hover:ring-cocoa/30"}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {s.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.foto} alt={s.nome} loading="lazy" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />}
                <div className="min-w-0"><p className="font-bold text-cocoa">{s.nome}</p><p className="text-sm text-cocoa/80">{fmtDur(s.duracao)}{temPromo(s) ? "" : ` · ${brl(s.preco)}`}</p>
                  {s.descricao && <p className="mt-1 whitespace-pre-line text-sm text-cocoa/70">{s.descricao}</p>}
                  {temPromo(s) && <><p className="text-sm text-cocoa/60 line-through">{brl(s.preco)}</p><p className="text-base font-extrabold text-cocoa">{brl(precoFinal(s))}</p></>}</div></div>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${sel ? "border-cocoa bg-cocoa text-white" : "border-cocoa/40"}`}>{sel && <Icon name="check" className="h-3.5 w-3.5" />}</span>
            </div>
            {adicionais.length > 0 && (
              <button type="button" onClick={(e) => { e.stopPropagation(); if (s.id !== servicoId) { setServicoId(s.id); setAds([]); setHora(""); } setAdOpen(true); }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sand px-3.5 py-2 text-xs font-semibold text-cocoa"><Icon name="plus" className="h-3.5 w-3.5" />Ver adicionais{sel && ads.length > 0 ? ` (${ads.length})` : ""}</button>
            )}
          </div>
        );
      })}
    </div>,
    // 1: data e horário
    <div key="s1" className="space-y-4">
      <h1 className="text-xl font-extrabold text-cocoa">Escolha a data do seu atendimento</h1>
      <button type="button" onClick={() => setCalOpen(true)} className={`${inp} flex items-center justify-between text-left`} aria-label="Escolher data">
        <span className={data ? "text-cocoa" : "text-cocoa/60"}>{data ? `${DIAS[dow(data)]}, ${fmtDate(data)}` : "Selecione a data"}</span><Icon name="calendar" className="h-5 w-5 text-cocoa" />
      </button>
      {err && <p role="alert" className="text-sm font-semibold text-rose-700">{err}</p>}
      {data && (
        <div>
          <h2 className="mb-2 text-base font-bold text-cocoa">Horários disponíveis ({fmtDur(dur)} de atendimento)</h2>
          {livres.length === 0 ? <p className={`${card} p-4 text-sm text-cocoa/80`}>Sem horários neste dia. Escolha outra data.</p> : null}
          <div className="grid grid-cols-4 gap-2">
            {horariosDoDia(settings, data).map((h) => { const ok = livres.includes(h); return (
              <button key={h} type="button" disabled={!ok} onClick={() => setHora(h)} aria-pressed={hora === h}
                className={`rounded-xl py-2.5 text-sm font-semibold transition ${hora === h ? "bg-cocoa text-white shadow-md" : ok ? "bg-white/80 text-cocoa ring-1 ring-cocoa/10 hover:bg-beige/60" : "indisp"}`}>{h}</button>); })}
          </div>
          <p className="mt-2 text-xs text-cocoa/70">Horários riscados estão ocupados ou indisponíveis.</p>
        </div>
      )}
    </div>,
    // 2: formato
    <div key="s2" className="space-y-3">
      <h1 className="text-xl font-extrabold text-cocoa">Formato de unha desejado</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Formato da unha">
        {FORMATOS.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={formato === f.nome} onClick={() => setFormato(f.nome)}
            className={`${card} flex flex-col items-center p-3 transition ${formato === f.nome ? "!ring-2 !ring-cocoa" : "hover:ring-cocoa/30"}`}>
            <NailShape shape={f.id} className="h-36 w-auto" />
            <span className="mt-2 text-sm font-bold text-cocoa">{f.nome}</span>
          </button>
        ))}
      </div>
    </div>,
    // 3: tamanho
    <div key="s3" className="space-y-3">
      <h1 className="text-xl font-extrabold text-cocoa">Tamanho desejado</h1>
      <div className="space-y-2.5" role="radiogroup" aria-label="Tamanho">
        {TAMANHOS.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={tamanho === t} onClick={() => setTamanho(t)}
            className={`${card} flex w-full items-center justify-between p-4 text-left font-semibold text-cocoa transition ${tamanho === t ? "!ring-2 !ring-cocoa" : "hover:ring-cocoa/30"}`}>
            {t}<span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${tamanho === t ? "border-cocoa bg-cocoa text-white" : "border-cocoa/40"}`}>{tamanho === t && <Icon name="check" className="h-3.5 w-3.5" />}</span>
          </button>
        ))}
      </div>
    </div>,
    // 4: observações + confirmar
    <div key="s4" className="space-y-4">
      <h1 className="text-xl font-extrabold text-cocoa">Observações</h1>
      <textarea className={inp} rows={4} maxLength={500} placeholder="Conte o que for importante: cores, referências, alergias, ocasião..." value={obs} onChange={(e) => setObs(e.target.value)} aria-label="Observações" />
      {session ? (
        <p className="text-sm text-cocoa/80">Agendando como <b>{session.name}</b>.</p>
      ) : (
        <div className={`${card} space-y-3 p-4`}>
          <p className="text-[15px] font-extrabold text-cocoa">Seus dados</p>
          <label className="block text-[13px] font-semibold text-cocoa">Nome
            <input className={`${inp} mt-1.5 font-normal`} value={nome} maxLength={120} autoComplete="name" placeholder="Seu nome" onChange={(e) => setNome(e.target.value)} />
          </label>
          <label className="block text-[13px] font-semibold text-cocoa">Celular (WhatsApp)
            <input className={`${inp} mt-1.5 font-normal`} value={celular} inputMode="tel" autoComplete="tel" placeholder="(85) 99999-9999" onChange={(e) => setCelular(maskPhone(e.target.value))} />
          </label>
          <p className="text-xs text-cocoa/70">Não precisa de cadastro. Os demais dados (e-mail, aniversário etc.) você preenche depois, quando quiser, no seu perfil.</p>
          <button type="button" onClick={() => setLogin(true)} className="text-sm font-semibold text-cocoa underline underline-offset-4">Já tenho cadastro, entrar</button>
        </div>
      )}
      <div className={`${card} space-y-1.5 p-4 text-sm text-cocoa`}>
        <p className="text-xs font-bold uppercase tracking-wider text-cocoa/70">Resumo</p>
        <p><b>{sv?.nome}</b>{adsSel.length ? ` + ${adsSel.map((a) => a.nome).join(", ")}` : ""}</p>
        <p>{data && `${fmtDate(data)} às ${hora}`} · {fmtDur(dur)}</p>
        <p>Unha {formato.toLowerCase()} · tamanho: {tamanho.toLowerCase()}</p>
        <p className="pt-1 text-base font-extrabold">Total {brl(total)} · sinal {brl(sinalDe(total))}</p>
      </div>
      {err && <p role="alert" className="text-sm font-semibold text-rose-700">{err}</p>}
      <button type="button" disabled={busy} onClick={confirmar} className="flex h-14 w-full items-center justify-center rounded-full bg-cocoa text-[15px] font-bold text-white shadow-lg shadow-ink/25 transition active:scale-[0.98]">{busy ? "Reservando..." : "Confirmar agendamento"}</button>
      <div className="rounded-2xl border border-beige bg-beige/40 p-4">
        <p className="text-[15px] font-extrabold text-cocoa">Seu pix ficará disponível por {validade} minutos</p>
        <p className="mt-1 text-sm leading-relaxed text-cocoa/85">Pague dentro desse prazo para não perder o horário reservado. Alterações e cancelamentos são feitos diretamente pelo WhatsApp do Studio.</p>
      </div>
    </div>,
  ];

  return (
    <>
      {shell(
        <>
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div key={step} initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -40 }} transition={{ duration: 0.4, ease: "easeOut" }}>
              {stepBody[step]}
            </motion.div>
          </AnimatePresence>
        </>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/40 bg-[#faf8f4]/80 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl gap-3">
          <button type="button" onClick={() => go(step - 1)} disabled={step === 0} className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-sand text-sm font-semibold text-cocoa disabled:opacity-40"><Icon name="left" className="h-4 w-4" />Voltar</button>
          {step < STEPS.length - 1 && (
            <button type="button" onClick={() => go(step + 1)} disabled={!valid} className="flex h-12 flex-[1.4] items-center justify-center gap-1.5 rounded-full bg-cocoa text-sm font-bold text-white shadow-md disabled:opacity-40">Avançar<Icon name="right" className="h-4 w-4" /></button>
          )}
        </div>
      </div>

      <LoginModal open={login} onClose={() => setLogin(false)} onSignup={() => setLogin(false)} />

      <Sheet open={adOpen} onClose={() => setAdOpen(false)} title="Adicionais" footer={<Btn className="flex-1" onClick={() => setAdOpen(false)}>Confirmar{ads.length ? ` (${ads.length})` : ""}</Btn>}>
        <p className="text-sm text-cocoa/80">Marque o que deseja somar ao seu serviço.</p>
        <ul className="space-y-2">
          {adicionais.map((a) => (
            <li key={a.id}><label className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3 ${ads.includes(a.id) ? "bg-beige/60" : "bg-sand/70"}`}>
              <input type="checkbox" className="h-5 w-5 accent-[#4a321e]" checked={ads.includes(a.id)} onChange={() => { setAds((l) => (l.includes(a.id) ? l.filter((x) => x !== a.id) : [...l, a.id])); setHora(""); }} />
              {a.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={a.foto} alt={a.nome} loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover" />}
              <span className="min-w-0 flex-1 font-semibold text-cocoa">{a.nome}</span><b className="shrink-0 text-cocoa">+ {brl(a.preco)}</b></label></li>
          ))}
        </ul>
      </Sheet>

      <Sheet open={calOpen} onClose={() => setCalOpen(false)} title="Escolha a data">
        <Calendar value={data} isAvailable={diaLivre} onPick={(d) => { setData(d); setHora(""); setCalOpen(false); }} />
      </Sheet>
    </>
  );
}
