"use client";
import { useMemo, useState } from "react";
import { type Adicional, type Agendamento, type Bloqueio, type Servico, type Settings, defaultSettings, useStore, DIAS, K, MESES, addDays, brl, precoFinal, temPromo, ordenarServicos, defaultAdicionais, defaultServicos, dow, fmtDate, num, slotsDoDia, todayISO, uid, useList } from "@/lib/data";
import { onlyDigits } from "@/lib/auth";
import { fmtDur, moneyToMask } from "@/lib/mask";
import { useClients } from "./Clientes";
import { Btn, Card, Empty, Field, Icon, Sheet, Title, inp, useConfirm, DateField, MoneyInput, PhoneInput } from "./ui";

type View = "dia" | "semana" | "mes";

export default function Agenda() {
  const [agenda, setAgenda] = useList<Agendamento>(K.agenda, []);
  const [settings] = useStore<Settings>(K.settings, defaultSettings);
  const [bloqueios, setBloqueios] = useList<Bloqueio>(K.bloqueios, []);
  const [servicos] = useList<Servico>(K.servicos, defaultServicos);
  const [adicionais] = useList<Adicional>(K.adicionais, defaultAdicionais);
  const [clients] = useClients();
  const [ask, confirmNode] = useConfirm();
  const [view, setView] = useState<View>("dia");
  const [day, setDay] = useState(todayISO());
  const [novo, setNovo] = useState<null | { cliente: string; nome: string; whats: string; servicoId: string; ads: string[]; data: string; hora: string; valor: string; pago: Agendamento["pago"] }>(null);
  const [blk, setBlk] = useState<Bloqueio | null>(null);
  const [det, setDet] = useState<Agendamento | null>(null);
  const [re, setRe] = useState<null | { data: string; hora: string }>(null);
  const [err, setErr] = useState("");

  const blocked = (d: string) => bloqueios.find((b) => d >= b.inicio && d <= b.fim);
  const ativos = ordenarServicos(servicos.filter((s) => s.ativo));
  const byDay = (d: string) => agenda.filter((a) => a.data === d && a.status !== "cancelado").sort((a, b) => a.hora.localeCompare(b.hora));

  const step = view === "dia" ? 1 : view === "semana" ? 7 : 30;
  const move = (dir: number) => {
    if (view === "mes") { const d = new Date(day + "T12:00:00"); d.setMonth(d.getMonth() + dir, 1); setDay(d.toLocaleDateString("sv-SE")); }
    else setDay(addDays(day, dir * step));
  };
  const weekStart = addDays(day, -dow(day));
  const label = view === "dia" ? `${DIAS[dow(day)]}, ${fmtDate(day)}` : view === "semana" ? `${fmtDate(weekStart)} a ${fmtDate(addDays(weekStart, 6))}` : `${MESES[+day.slice(5, 7) - 1]} de ${day.slice(0, 4)}`;

  const sv = novo ? servicos.find((s) => s.id === novo.servicoId) : undefined;
  const dur = (sv?.duracao ?? 0) + (novo ? adicionais.filter((a) => novo.ads.includes(a.id)).reduce((t, a) => t + a.duracao, 0) : 0);
  const total = (sv ? precoFinal(sv) : 0) + (novo ? adicionais.filter((a) => novo.ads.includes(a.id)).reduce((t, a) => t + a.preco, 0) : 0);
  const slots = useMemo(() => (novo && dur ? slotsDoDia(novo.data, dur, agenda, bloqueios, undefined, settings) : []), [novo, dur, agenda, bloqueios, settings]);

  const reSlots = useMemo(() => (re && det ? slotsDoDia(re.data, det.duracao, agenda, bloqueios, det.id, settings) : []), [re, det, agenda, bloqueios, settings]);
  function reagendar() {
    if (!re || !det) return;
    if (!re.hora) return setErr("Escolha um horário disponível.");
    if (re.data === det.data && re.hora === det.hora) { setRe(null); return; }
    setAgenda((l) => l.map((x) => x.id === det.id ? { ...x, data: re.data, hora: re.hora } : x));
    setDet({ ...det, data: re.data, hora: re.hora }); setDay(re.data); setRe(null); setErr("");
  }

  const openNovo = (data = day, hora = "") => { setErr(""); setNovo({ cliente: "", nome: "", whats: "", servicoId: ativos[0]?.id ?? "", ads: [], data, hora, valor: "", pago: "nao" }); };
  const upd = (p: Partial<NonNullable<typeof novo>>) => novo && setNovo({ ...novo, ...p });

  function salvar() {
    if (!novo || !sv) return;
    const c = clients.find((x) => onlyDigits(x.whatsapp) === novo.cliente);
    const nome = c ? c.nome : novo.nome.trim();
    if (!nome) return setErr("Escolha a cliente ou informe o nome.");
    if (!novo.hora) return setErr("Escolha um horário disponível.");
    const valor = novo.valor ? num(novo.valor) : total;
    setAgenda((l) => [...l, { id: uid(), clienteNome: nome, clienteWhats: c ? c.whatsapp : novo.whats, servicoId: sv.id, servicoNome: sv.nome + (novo.ads.length ? " + adicionais" : ""), adicionais: novo.ads, data: novo.data, hora: novo.hora, duracao: dur, valor, pago: novo.pago, status: "agendado", fidelidade: sv.fidelidade, criadoEm: new Date().toISOString() }]);
    setNovo(null); setDay(novo.data);
  }

  const apptBtn = (a: Agendamento) => (
    <button key={a.id} onClick={() => { setDet(a); setRe(null); }} className={`w-full rounded-2xl p-3 text-left text-sm ${a.status === "concluido" ? "bg-beige/60" : "bg-cocoa text-white"}`}>
      <span className="font-bold">{a.hora}</span> · {a.clienteNome}<span className="block truncate text-xs opacity-80">{a.servicoNome}</span>
    </button>
  );

  return (
    <div>
      <Title sub="Horário de atendimento: 08h às 18h, com almoço das 12h às 13h" action={
        <div className="flex gap-2"><Btn kind="soft" onClick={() => setBlk({ id: uid(), inicio: day, fim: day, motivo: "" })}><Icon name="lock" className="h-4 w-4" />Bloquear período</Btn>
          <Btn onClick={() => openNovo()}><Icon name="plus" className="h-4 w-4" />Agendar cliente</Btn></div>}>Agenda</Title>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-full bg-sand p-1 text-sm font-semibold" role="tablist">
          {(["dia", "semana", "mes"] as View[]).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-full px-4 py-2 capitalize ${view === v ? "bg-cocoa text-white" : "text-cocoa/85"}`}>{v === "mes" ? "Mês" : v === "dia" ? "Dia" : "Semana"}</button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button aria-label="Anterior" onClick={() => move(-1)} className="grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa"><Icon name="left" /></button>
          <button onClick={() => setDay(todayISO())} className="rounded-full bg-sand px-3.5 py-2.5 text-sm font-semibold text-cocoa">Hoje</button>
          <button aria-label="Próximo" onClick={() => move(1)} className="grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa"><Icon name="right" /></button>
        </div>
      </div>
      <p className="mb-3 text-base font-bold text-cocoa">{label}</p>

      {view === "dia" && (
        <div className="space-y-2">
          {blocked(day) && <Card className="bg-rose-50"><p className="text-sm font-semibold text-rose-900">Dia bloqueado{blocked(day)!.motivo ? `: ${blocked(day)!.motivo}` : ""}. Clientes não conseguem agendar.</p></Card>}
          {byDay(day).length === 0 ? <Empty>Nenhum agendamento neste dia.</Empty> : byDay(day).map((a) => (
            <button key={a.id} onClick={() => { setDet(a); setRe(null); }} className="flex w-full items-center gap-3 rounded-2xl bg-white/75 p-3 text-left ring-1 ring-cocoa/5">
              <span className="grid h-12 w-16 shrink-0 place-items-center rounded-xl bg-cocoa text-sm font-bold text-white">{a.hora}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-bold text-cocoa">{a.clienteNome}</span><span className="block truncate text-sm text-cocoa/80">{a.servicoNome} · {fmtDur(a.duracao)}</span></span>
              <span className="shrink-0 text-right text-sm font-semibold text-cocoa">{brl(a.valor)}<span className="block text-[11px] font-medium text-cocoa/75">{a.status === "concluido" ? "Concluído" : a.pago === "total" ? "Pago" : a.pago === "sinal" ? "Sinal pago" : "Sem pagamento"}</span></span>
            </button>
          ))}
        </div>
      )}

      {view === "semana" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((d) => (
            <Card key={d} className={d === todayISO() ? "ring-2 ring-cocoa/40" : ""}>
              <button onClick={() => { setDay(d); setView("dia"); }} className="mb-2 flex w-full items-center justify-between text-left">
                <span className="font-bold text-cocoa">{DIAS[dow(d)]} {d.slice(8)}</span>{blocked(d) && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">Bloqueado</span>}
              </button>
              <div className="space-y-1.5">{byDay(d).length ? byDay(d).map(apptBtn) : <p className="text-xs text-cocoa/65">Livre</p>}</div>
            </Card>
          ))}
        </div>
      )}

      {view === "mes" && (() => {
        const first = day.slice(0, 7) + "-01"; const start = addDays(first, -dow(first));
        return (
          <div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-cocoa/70">{DIAS.map((d) => <span key={d}>{d}</span>)}</div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {Array.from({ length: 42 }, (_, i) => addDays(start, i)).map((d) => {
                const n = byDay(d).length; const inMonth = d.slice(0, 7) === day.slice(0, 7);
                return (
                  <button key={d} onClick={() => { setDay(d); setView("dia"); }} aria-label={`${fmtDate(d)}: ${n} agendamento(s)`}
                    className={`flex aspect-square min-w-0 flex-col items-center justify-center rounded-xl text-sm font-semibold ${blocked(d) ? "bg-rose-100 text-rose-800" : inMonth ? "bg-white/80 text-cocoa" : "bg-transparent text-cocoa/60"} ${d === todayISO() ? "ring-2 ring-cocoa" : ""}`}>
                    {d.slice(8)}{n > 0 && <span className="mt-0.5 rounded-full bg-cocoa px-1.5 text-[10px] text-white">{n}</span>}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-cocoa/75">Dias em rosa estão bloqueados. Toque num dia para abrir.</p>
          </div>
        );
      })()}

      {bloqueios.length > 0 && (
        <section className="mt-8"><h2 className="mb-2 text-base font-bold text-cocoa">Períodos bloqueados</h2>
          <ul className="space-y-2">{bloqueios.map((b) => (
            <li key={b.id}><Card className="flex items-center justify-between gap-3"><span className="min-w-0 text-sm text-cocoa"><b>{fmtDate(b.inicio)}{b.fim !== b.inicio ? ` a ${fmtDate(b.fim)}` : ""}</b>{b.motivo ? ` · ${b.motivo}` : ""}</span>
              <Btn kind="danger" onClick={() => ask({ title: "Excluir este bloqueio?", text: "Os dias voltam a ficar disponíveis para agendamento.", onYes: () => setBloqueios((l) => l.filter((x) => x.id !== b.id)) })}><Icon name="trash" className="h-4 w-4" /></Btn></Card></li>))}</ul></section>
      )}

      <Sheet open={!!novo} onClose={() => setNovo(null)} title="Agendar cliente" footer={<><Btn kind="soft" className="flex-1" onClick={() => setNovo(null)}>Cancelar</Btn><Btn className="flex-1" onClick={salvar} disabled={!sv}>Agendar</Btn></>}>
        {novo && <>
          <Field label="Cliente">
            <select className={inp} value={novo.cliente} onChange={(e) => upd({ cliente: e.target.value })}>
              <option value="">Outra pessoa (sem cadastro)</option>
              {clients.map((c) => <option key={c.whatsapp} value={onlyDigits(c.whatsapp)}>{c.nome}</option>)}
            </select></Field>
          {!novo.cliente && <div className="grid grid-cols-2 gap-3"><Field label="Nome *"><input className={inp} value={novo.nome} onChange={(e) => upd({ nome: e.target.value })} /></Field>
            <Field label="WhatsApp"><PhoneInput value={novo.whats} onChange={(v) => upd({ whats: v })} /></Field></div>}
          {ativos.length === 0 ? <Empty>Cadastre um serviço primeiro, na aba Serviços.</Empty> : <>
            <Field label="Serviço"><select className={inp} value={novo.servicoId} onChange={(e) => upd({ servicoId: e.target.value, hora: "" })}>
              {ativos.map((s) => <option key={s.id} value={s.id}>{s.nome} · {temPromo(s) ? `${brl(precoFinal(s))} (promo)` : brl(s.preco)} · {fmtDur(s.duracao)}</option>)}</select></Field>
            {adicionais.length > 0 && <Field label="Adicionais"><div className="flex flex-wrap gap-2">{adicionais.map((a) => (
              <label key={a.id} className={`cursor-pointer rounded-full px-3.5 py-2 text-sm font-semibold ${novo.ads.includes(a.id) ? "bg-cocoa text-white" : "bg-sand text-cocoa"}`}>
                <input type="checkbox" className="sr-only" checked={novo.ads.includes(a.id)} onChange={() => upd({ ads: novo.ads.includes(a.id) ? novo.ads.filter((x) => x !== a.id) : [...novo.ads, a.id], hora: "" })} />{a.nome} (+{brl(a.preco)})</label>))}</div></Field>}
            <Field label="Data"><DateField value={novo.data} min={todayISO()} onChange={(v) => upd({ data: v || novo.data, hora: "" })} /></Field>
            <Field label={`Horário (${fmtDur(dur)})`}>
              {blocked(novo.data) ? <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900">Data bloqueada. Escolha outro dia.</p> : slots.length === 0 ? <p className="rounded-2xl bg-sand p-3 text-sm text-cocoa/85">Sem horários livres neste dia.</p> : (
                <div className="grid grid-cols-4 gap-2">{slots.map((h) => <button type="button" key={h} onClick={() => upd({ hora: h })} className={`rounded-xl py-2 text-sm font-semibold ${novo.hora === h ? "bg-cocoa text-white" : "bg-sand text-cocoa"}`}>{h}</button>)}</div>)}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Valor (R$)" hint={`Sugerido: ${brl(total)}`}><MoneyInput placeholder={moneyToMask(total) || "0,00"} value={novo.valor} onChange={(v) => upd({ valor: v })} /></Field>
              <Field label="Pagamento"><select className={inp} value={novo.pago} onChange={(e) => upd({ pago: e.target.value as Agendamento["pago"] })}><option value="nao">Não pago</option><option value="sinal">Sinal pago</option><option value="total">Pago 100%</option></select></Field>
            </div>
          </>}
          {err && <p role="alert" className="text-sm font-semibold text-rose-700">{err}</p>}
        </>}
      </Sheet>

      <Sheet open={!!blk} onClose={() => setBlk(null)} title="Bloquear período" footer={<><Btn kind="soft" className="flex-1" onClick={() => setBlk(null)}>Cancelar</Btn><Btn className="flex-1" onClick={() => { if (blk && blk.fim >= blk.inicio) { setBloqueios((l) => [...l, blk]); setBlk(null); } }}>Bloquear</Btn></>}>
        {blk && <>
          <p className="text-sm text-cocoa/85">Nos dias bloqueados as clientes não conseguem agendar.</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="De"><DateField value={blk.inicio} onChange={(v) => v && setBlk({ ...blk, inicio: v, fim: blk.fim < v ? v : blk.fim })} /></Field>
            <Field label="Até"><DateField min={blk.inicio} value={blk.fim} onChange={(v) => v && setBlk({ ...blk, fim: v })} /></Field>
          </div>
          <Field label="Motivo (opcional)"><input className={inp} placeholder="Ex.: férias, feriado" value={blk.motivo} onChange={(e) => setBlk({ ...blk, motivo: e.target.value })} /></Field>
        </>}
      </Sheet>

      <Sheet open={!!det} onClose={() => { setDet(null); setRe(null); }} title="Agendamento"
        footer={det && <>
          {det.status === "agendado" && <Btn className="flex-1" onClick={() => { setAgenda((l) => l.map((x) => x.id === det.id ? { ...x, status: "concluido", pagoAntes: x.pago, pago: "total" } : x)); setDet(null); setRe(null); }}>Concluir atendimento</Btn>}
          {det.status === "concluido" && <Btn className="flex-1" onClick={() => ask({ title: "Retomar este atendimento?", text: "Ele volta para agendado e o pagamento volta ao que era antes de concluir (em registros antigos, fica como está).", label: "Sim, retomar", onYes: () => { setAgenda((l) => l.map((x) => { if (x.id !== det.id) return x; const { pagoAntes, ...r } = x; return { ...r, status: "agendado", pago: pagoAntes ?? x.pago }; })); setDet(null); setRe(null); } })}>Retomar atendimento</Btn>}
          {det.status !== "cancelado" && <Btn kind="danger" className="flex-1" onClick={() => ask({ title: "Cancelar este agendamento?", text: "O horário ficará livre novamente.", label: "Sim, cancelar", onYes: () => { setAgenda((l) => l.map((x) => x.id === det.id ? { ...x, status: "cancelado" } : x)); setDet(null); setRe(null); } })}>Cancelar</Btn>}</>}>
        {det && <div className="space-y-3 text-cocoa">
          <div>
            <p className="break-words text-xl font-extrabold leading-tight">{det.clienteNome}</p>
            <span className="mt-1.5 inline-block rounded-full bg-sand px-3 py-1 text-xs font-bold">{det.status === "concluido" ? "Concluído" : det.status === "cancelado" ? "Cancelado" : "Agendado"}</span>
          </div>

          <div className="rounded-2xl bg-white/75 p-4 ring-1 ring-cocoa/5">
            <p className="text-xs font-semibold uppercase tracking-wide text-cocoa/70">Data e horário</p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-bold">{DIAS[dow(det.data)]}, {fmtDate(det.data)} às {det.hora}</p>
              {det.status === "agendado" && !re && <Btn kind="soft" onClick={() => { setErr(""); setRe({ data: det.data, hora: det.hora }); }}>Reagendar</Btn>}
            </div>
            <p className="text-sm text-cocoa/80">Duração: {fmtDur(det.duracao)}</p>
            {re && <div className="mt-3 space-y-3 border-t border-cocoa/10 pt-3">
              <Field label="Nova data"><DateField value={re.data} min={todayISO()} onChange={(v) => setRe({ data: v || re.data, hora: "" })} /></Field>
              <Field label="Novo horário">
                {blocked(re.data) ? <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900">Data bloqueada. Escolha outro dia.</p> : reSlots.length === 0 ? <p className="rounded-2xl bg-sand p-3 text-sm text-cocoa/85">Sem horários livres neste dia.</p> : (
                  <div className="grid grid-cols-4 gap-2">{reSlots.map((h) => <button type="button" key={h} onClick={() => setRe({ ...re, hora: h })} className={`rounded-xl py-2 text-sm font-semibold ${re.hora === h ? "bg-cocoa text-white" : "bg-sand text-cocoa"}`}>{h}</button>)}</div>)}
              </Field>
              {err && <p role="alert" className="text-sm font-semibold text-rose-700">{err}</p>}
              <div className="flex gap-2"><Btn kind="soft" className="flex-1" onClick={() => { setRe(null); setErr(""); }}>Voltar</Btn><Btn className="flex-1" onClick={reagendar}>Confirmar nova data</Btn></div>
            </div>}
          </div>

          <div className="rounded-2xl bg-white/75 p-4 ring-1 ring-cocoa/5">
            <p className="text-xs font-semibold uppercase tracking-wide text-cocoa/70">Serviço</p>
            <p className="mt-1 break-words text-base font-bold">{det.servicoNome}</p>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-cocoa/70">Valor</p>
            <p className="text-xl font-extrabold">{brl(det.valor)}</p>
          </div>

          <Field label="Pagamento"><select className={inp} value={det.pago} onChange={(e) => { const v = e.target.value as Agendamento["pago"]; setAgenda((l) => l.map((x) => x.id === det.id ? { ...x, pago: v } : x)); setDet({ ...det, pago: v }); }}>
            <option value="nao">Não pago</option><option value="sinal">Sinal pago</option><option value="total">Pago 100%</option></select></Field>
          {det.fidelidade && <p className="rounded-2xl bg-sand p-3 text-xs text-cocoa/85">Este serviço conta no cartão fidelidade quando pago 100%. Ao concluir o atendimento, o valor é considerado pago por inteiro.</p>}
        </div>}
      </Sheet>
      {confirmNode}
    </div>
  );
}
