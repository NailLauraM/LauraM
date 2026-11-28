"use client";
import { useEffect, useState } from "react";
import { type Settings } from "@/lib/data";
import { montarTexto, VARIAVEIS } from "@/lib/lembretes";
import { Card, Field, inp } from "./ui";

type Envio = { tipo: string; status: string; erro: string | null; tentativas: number; quando: string; cliente: string; data: string; hora: string };
const exemplo = { clienteNome: "Maria Silva", servicoNome: "Alongamento em gel", data: "2026-12-05", hora: "14:30" };
const ROT: Record<string, string> = { enviado: "Enviado", falhou: "Falhou", enviando: "Enviando" };

export default function Lembretes({ s, up }: { s: Settings; up: (p: Partial<Settings>) => void }) {
  const [info, setInfo] = useState<{ provedor: string | null; envios: Envio[] } | null>(null);
  useEffect(() => {
    let vivo = true;
    fetch("/api/admin/lembretes", { cache: "no-store", credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo && j) setInfo(j); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  const bloco = (tipo: "24h" | "3h", titulo: string) => {
    const on = tipo === "24h" ? s.lembrete24h : s.lembrete3h;
    const texto = tipo === "24h" ? s.lembreteTexto24h : s.lembreteTexto3h;
    const chave = tipo === "24h" ? "lembreteTexto24h" : "lembreteTexto3h";
    const ligaChave = tipo === "24h" ? "lembrete24h" : "lembrete3h";
    return (
      <div className="space-y-2 rounded-2xl bg-white/60 p-3">
        <label className="flex items-center gap-3 text-sm font-bold text-cocoa">
          <input type="checkbox" className="h-5 w-5" checked={on} onChange={(e) => up({ [ligaChave]: e.target.checked } as Partial<Settings>)} />{titulo}
        </label>
        <Field label="Texto da mensagem" hint={`Variáveis: ${VARIAVEIS.map((v) => `{${v}}`).join(" ")}`}>
          <textarea className={inp} rows={3} maxLength={600} value={texto} onChange={(e) => up({ [chave]: e.target.value } as Partial<Settings>)} />
        </Field>
        <p className="text-xs text-cocoa/75"><b>Prévia:</b> {montarTexto(texto, exemplo)}</p>
      </div>
    );
  };

  return (
    <Card className="space-y-3">
      <h2 className="font-bold text-cocoa">Lembretes por WhatsApp</h2>
      <p className="text-xs text-cocoa/75">Enviados automaticamente só para agendamentos confirmados (sinal pago). Quem agenda com menos de 24h de antecedência não recebe o lembrete de 24h, e com menos de 3h não recebe nenhum.</p>
      {info && !info.provedor && <p role="status" className="rounded-xl bg-sand px-3 py-2 text-xs font-semibold text-cocoa">Envio ainda não ativado: falta conectar o provedor de WhatsApp. Os textos já podem ser ajustados.</p>}
      {info?.provedor === "meta" && <p className="rounded-xl bg-sand px-3 py-2 text-xs font-semibold text-cocoa">Com a API oficial da Meta, o WhatsApp envia o texto do modelo aprovado na Meta (ver docs/whatsapp-meta.md). Os textos abaixo servem de referência e prévia; para mudar a mensagem enviada, crie um novo modelo na Meta.</p>}
      {bloco("24h", "Lembrar 1 dia antes")}
      {bloco("3h", "Lembrar 3 horas antes")}
      <div>
        <h3 className="mb-1 text-sm font-bold text-cocoa">Últimos envios</h3>
        {!info ? <p className="text-xs text-cocoa/75">Carregando…</p> : info.envios.length === 0 ? <p className="text-xs text-cocoa/75">Nenhum lembrete enviado ainda.</p> : (
          <ul className="space-y-1">{info.envios.map((e, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/60 px-3 py-2 text-xs text-cocoa">
              <span className="min-w-0 truncate"><b>{e.cliente || "Cliente"}</b> · {e.tipo === "24h" ? "1 dia antes" : "3h antes"} · {e.data ? e.data.split("-").reverse().join("/") : ""} {e.hora}</span>
              <span className={`font-bold ${e.status === "falhou" ? "text-rose-800" : ""}`} title={e.erro ?? ""}>{ROT[e.status] ?? e.status}{e.status === "falhou" && e.erro ? `: ${e.erro}` : ""}</span>
            </li>))}</ul>
        )}
      </div>
    </Card>
  );
}
