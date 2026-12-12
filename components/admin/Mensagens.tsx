"use client";
import { useEffect, useState } from "react";
import { K, type Settings, defaultSettings, uid, useStore } from "@/lib/data";
import { MENSAGEM_AVALIACAO, MENSAGENS_PADRAO, type Mensagem, VARIAVEIS, montarTexto, paraMeta, variaveisDe } from "@/lib/lembretes";
import { Btn, Card, Field, Icon, Title, inp, useConfirm } from "./ui";

type Envio = { mensagemId: string; status: string; erro: string | null; quando: string; cliente: string; data: string; hora: string };
type Info = { ultimaCron: number | null; provedor: string | null; modelos: Record<string, string> | null; envios: Envio[] };
const exemplo = variaveisDe({ clienteNome: "Maria Silva", servicoNome: "Alongamento em gel", data: "2026-12-05", hora: "14:30", valor: 150, sinal: 75 }, "https://g.page/r/exemplo");
const ROT: Record<string, string> = { enviado: "Enviado", falhou: "Falhou", enviando: "Enviando" };
const MODELO: Record<string, string> = { APPROVED: "Aprovado", PENDING: "Em análise na Meta", REJECTED: "Rejeitado", PAUSED: "Pausado", DISABLED: "Desativado" };
const UNID = { minutos: 1, horas: 60, dias: 1440 } as const;
type Unid = keyof typeof UNID;
const melhorUnidade = (min: number): Unid => (min >= 1440 && min % 1440 === 0 ? "dias" : min >= 60 && min % 60 === 0 ? "horas" : "minutos");
const slug = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

export default function Mensagens() {
  const [lista, setLista] = useStore<Mensagem[]>(K.mensagens, MENSAGENS_PADRAO);
  const [cfg, setCfg] = useStore<Settings>(K.settings, defaultSettings);
  const [info, setInfo] = useState<Info | null>(null);
  const [ask, confirmNode] = useConfirm();
  const [copiado, setCopiado] = useState("");
  useEffect(() => {
    let vivo = true;
    fetch("/api/admin/mensagens", { cache: "no-store", credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo && j) setInfo(j); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  const edit = (id: string, p: Partial<Mensagem>) => setLista(lista.map((m) => (m.id === id ? { ...m, ...p } : m)));
  const nova = () => setLista([...lista, { id: "msg-" + uid(), nome: "Novo lembrete", ativo: false, gatilho: "antes", minutosAntes: 60, modeloMeta: "novo_lembrete",
    texto: "Oi, {nome}! Seu horário de {servico} é {dia}, {data} às {hora}. Te espero! 💖" }]);
  const novaAvaliacao = () => setLista([...lista, { ...MENSAGEM_AVALIACAO, id: "msg-" + uid() }]);
  const copiar = async (id: string, t: string) => { try { await navigator.clipboard.writeText(t); setCopiado(id); setTimeout(() => setCopiado(""), 2000); } catch { /* sem permissão: o texto está visível para copiar à mão */ } };

  const statusModelo = (m: Mensagem) => {
    if (!info?.provedor || info.provedor !== "meta") return null;
    if (!info.modelos) return "Status manual: confira em WhatsApp Manager → Modelos de mensagem";
    const st = info.modelos[m.modeloMeta];
    return st ? MODELO[st] ?? st : "Ainda não cadastrado na Meta";
  };

  return (
    <div className="space-y-5">
      <Title sub="Mensagens automáticas enviadas por WhatsApp às clientes" action={<div className="flex flex-wrap gap-2"><Btn kind="soft" onClick={novaAvaliacao}>Modelo: pedir avaliação</Btn><Btn onClick={nova}><Icon name="plus" className="h-4 w-4" />Nova mensagem</Btn></div>}>Mensagens</Title>
      {info?.provedor && (!info.ultimaCron || Date.now() - info.ultimaCron > 15 * 60_000) && <p role="alert" className="rounded-2xl bg-red-100 px-4 py-3 text-sm font-semibold text-red-800">O agendador (cron-job.org) não chama o site há mais de 15 minutos{info.ultimaCron ? "" : " ou ainda não chamou"}. Os lembretes não serão enviados até ele voltar. Confira o job &quot;Lembretes Laura&quot; no cron-job.org.</p>}
      {info?.provedor && info.ultimaCron && Date.now() - info.ultimaCron <= 15 * 60_000 && <p role="status" className="rounded-2xl bg-emerald-100 px-4 py-3 text-sm font-semibold text-emerald-800">Agendador ativo: última verificação às {new Date(info.ultimaCron).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" })}.</p>}
      {info && !info.provedor && <p role="status" className="rounded-2xl bg-sand px-4 py-3 text-sm font-semibold text-cocoa">Envio ainda não ativado: falta conectar o WhatsApp (API da Meta). Você já pode ajustar os textos.</p>}
      <p className="text-xs text-cocoa/75">Com a API oficial da Meta, cada mensagem usa um <b>modelo aprovado</b>. Depois de editar um texto, cadastre um modelo novo na Meta com o texto mostrado em cada cartão e use o mesmo nome aqui. Variáveis: {VARIAVEIS.map((v) => `{${v.k}}`).join(" ")}.</p>

      <Card>
        <Field label="Link de avaliação" hint="Usado na variável {avaliacao} (ex.: link de avaliação do Google Meu Negócio). Mensagens com {avaliacao} só são enviadas se este link estiver preenchido.">
          <input className={inp} inputMode="url" placeholder="https://g.page/r/..." maxLength={300} value={cfg.linkAvaliacao ?? ""} onChange={(e) => setCfg({ ...cfg, linkAvaliacao: e.target.value.trim() })} />
        </Field>
      </Card>

      {lista.length === 0 && <Card><p className="text-sm text-cocoa/80">Nenhuma mensagem. Toque em “Nova mensagem”.</p></Card>}
      {lista.map((m) => {
        const meta = paraMeta(m.texto);
        const un = melhorUnidade(m.minutosAntes);
        const st = statusModelo(m);
        return (
          <Card key={m.id} className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <input aria-label="Nome da mensagem" className={`${inp} !w-auto min-w-0 flex-1 font-bold`} maxLength={60} value={m.nome} onChange={(e) => edit(m.id, { nome: e.target.value })} />
              <label className="flex items-center gap-2 text-sm font-semibold text-cocoa"><input type="checkbox" className="h-5 w-5" checked={m.ativo} onChange={(e) => edit(m.id, { ativo: e.target.checked })} />Ligada</label>
              <button aria-label={`Remover ${m.nome}`} onClick={() => ask({ title: "Remover esta mensagem?", text: "Ela deixa de ser enviada. O histórico de envios continua guardado.", label: "Sim, remover", onYes: () => setLista(lista.filter((x) => x.id !== m.id)) })} className="grid h-10 w-10 place-items-center rounded-full bg-sand text-rose-800"><Icon name="trash" className="h-4 w-4" /></button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Quando enviar">
                <select className={inp} value={m.gatilho} onChange={(e) => edit(m.id, { gatilho: e.target.value as Mensagem["gatilho"], minutosAntes: e.target.value === "pagamento" ? 0 : m.minutosAntes || (e.target.value === "depois" ? 120 : 60) })}>
                  <option value="pagamento">Pagamento confirmado</option>
                  <option value="antes">Antes do atendimento</option>
                  <option value="depois">Depois do atendimento</option>
                </select>
              </Field>
              {m.gatilho !== "pagamento" && (
                <Field label={m.gatilho === "antes" ? "Quanto tempo antes do início" : "Quanto tempo depois do fim"}>
                  <div className="flex gap-2">
                    <input className={inp} inputMode="numeric" value={String(Math.round(m.minutosAntes / UNID[un]))} onChange={(e) => edit(m.id, { minutosAntes: Math.min(14 * 1440, Math.max(1, parseInt(e.target.value) || 1) * UNID[un]) })} />
                    <select aria-label="Unidade" className={inp} value={un} onChange={(e) => edit(m.id, { minutosAntes: Math.round(m.minutosAntes / UNID[un]) * UNID[e.target.value as Unid] })}>
                      <option value="minutos">minutos</option><option value="horas">horas</option><option value="dias">dias</option>
                    </select>
                  </div>
                </Field>
              )}
            </div>

            <Field label="Texto da mensagem">
              <textarea className={inp} rows={4} maxLength={900} value={m.texto} onChange={(e) => edit(m.id, { texto: e.target.value })} />
            </Field>
            <div className="flex flex-wrap gap-1.5" aria-label="Inserir variável">
              {VARIAVEIS.map((v) => <button key={v.k} type="button" title={v.d} onClick={() => edit(m.id, { texto: `${m.texto}{${v.k}}` })} className="rounded-full bg-sand px-3 py-1.5 text-xs font-semibold text-cocoa">{`{${v.k}}`}</button>)}
            </div>
            {meta.ordem.includes("avaliacao") && !(cfg.linkAvaliacao ?? "").trim() && <p role="alert" className="text-xs font-semibold text-rose-800">⚠ Esta mensagem usa {"{avaliacao}"} mas o link de avaliação (acima) está vazio: ela não será enviada.</p>}
            <p className="rounded-2xl bg-white/60 p-3 text-sm text-cocoa"><b>Prévia:</b> {montarTexto(m.texto, { ...exemplo, avaliacao: cfg.linkAvaliacao || "https://g.page/r/exemplo" })}</p>

            <div className="space-y-2 rounded-2xl bg-white/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-cocoa">Modelo na Meta</h3>
                {st && <span className={`rounded-full px-3 py-1 text-xs font-bold ${st === "Aprovado" ? "bg-emerald-100 text-emerald-900" : st.startsWith("Rejeit") || st.startsWith("Ainda") ? "bg-rose-100 text-rose-900" : "bg-sand text-cocoa"}`}>{st}</span>}
              </div>
              <Field label="Nome do modelo (igual ao cadastrado na Meta)" hint="Só letras minúsculas, números e _ (ex.: lembrete_2_horas)">
                <input className={inp} maxLength={60} value={m.modeloMeta} onChange={(e) => edit(m.id, { modeloMeta: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })} onBlur={() => !m.modeloMeta && edit(m.id, { modeloMeta: slug(m.nome) })} />
              </Field>
              <p className="text-xs font-semibold text-cocoa/80">Texto para cadastrar na Meta (categoria Utilidade, idioma Português do Brasil):</p>
              <pre className="whitespace-pre-wrap break-words rounded-xl bg-white/70 p-3 text-xs text-cocoa">{meta.corpo}</pre>
              {meta.ordem.length > 0 && <p className="text-xs text-cocoa/80">Exemplos a informar na Meta: {meta.ordem.map((k, i) => `{{${i + 1}}} = ${exemplo[k]}`).join(" · ")}</p>}
              {meta.avisos.map((a) => <p key={a} role="alert" className="text-xs font-semibold text-rose-800">⚠ {a}</p>)}
              <Btn kind="soft" onClick={() => copiar(m.id, meta.corpo)}>{copiado === m.id ? "Copiado!" : "Copiar texto"}</Btn>
            </div>
          </Card>
        );
      })}

      <Card>
        <h2 className="mb-2 font-bold text-cocoa">Últimos envios</h2>
        {!info ? <p className="text-xs text-cocoa/75">Carregando…</p> : info.envios.length === 0 ? <p className="text-xs text-cocoa/75">Nenhuma mensagem enviada ainda.</p> : (
          <ul className="space-y-1">{info.envios.map((e, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/60 px-3 py-2 text-xs text-cocoa">
              <span className="min-w-0 truncate"><b>{e.cliente || "Cliente"}</b> · {lista.find((m) => m.id === e.mensagemId)?.nome ?? e.mensagemId} · {e.data ? e.data.split("-").reverse().join("/") : ""} {e.hora}</span>
              <span className={`font-bold ${e.status === "falhou" ? "text-rose-800" : ""}`} title={e.erro ?? ""}>{ROT[e.status] ?? e.status}{e.status === "falhou" && e.erro ? `: ${e.erro}` : ""}</span>
            </li>))}</ul>
        )}
      </Card>
      {confirmNode}
    </div>
  );
}
