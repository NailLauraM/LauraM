// Regras dos lembretes por WhatsApp (sem acesso a banco: funções puras, fáceis de testar).
// Fuso do studio: America/Fortaleza (UTC-3, sem horário de verão).
import type { Agendamento, Settings } from "./domain";

export type TipoLembrete = "24h" | "3h";
const HORA = 3600_000;
/** Antecedência de cada lembrete e até quando ainda vale enviar atrasado (se o agendador ficar fora do ar). */
export const REGRAS: Record<TipoLembrete, { antes: number; atrasoMax: number }> = {
  "24h": { antes: 24 * HORA, atrasoMax: 6 * HORA },
  "3h": { antes: 3 * HORA, atrasoMax: 1 * HORA },
};

/** Início do atendimento como instante absoluto. */
export const inicioDe = (a: Pick<Agendamento, "data" | "hora">) => Date.parse(`${a.data}T${a.hora}:00-03:00`);

/** Só agendamentos vivos e confirmados (sinal ou total pago) recebem lembrete. */
export const confirmado = (a: Agendamento) => a.status === "agendado" && (a.pago === "sinal" || a.pago === "total");

/** Celular brasileiro em formato internacional (+5585999999999). Devolve null se não parecer um celular/fixo válido. */
export function normalizarTelefone(v: string): string | null {
  let d = String(v ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (!/^55\d{10,11}$/.test(d)) return null;
  return "+" + d;
}

const primeiroNome = (n: string) => String(n ?? "").trim().split(/\s+/)[0] ?? "";
const fmtData = (iso: string) => iso.split("-").reverse().join("/");
export const VARIAVEIS = ["nome", "servico", "data", "hora"] as const;

/** Troca {nome}, {servico}, {data} e {hora} no texto. */
export function montarTexto(modelo: string, a: Pick<Agendamento, "clienteNome" | "servicoNome" | "data" | "hora">): string {
  const v: Record<string, string> = { nome: primeiroNome(a.clienteNome), servico: a.servicoNome, data: fmtData(a.data), hora: a.hora };
  return modelo.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? v[k] : m)).trim();
}

export const ligado = (t: TipoLembrete, s: Settings) => (t === "24h" ? s.lembrete24h : s.lembrete3h) !== false;
export const modeloDe = (t: TipoLembrete, s: Settings) => (t === "24h" ? s.lembreteTexto24h : s.lembreteTexto3h);

export type Variaveis = { nome: string; servico: string; data: string; hora: string };
export const variaveisDe = (a: Pick<Agendamento, "clienteNome" | "servicoNome" | "data" | "hora">): Variaveis =>
  ({ nome: primeiroNome(a.clienteNome), servico: a.servicoNome, data: fmtData(a.data), hora: a.hora });
export type Devido = { agendamento: Agendamento; tipo: TipoLembrete; telefone: string | null; texto: string; vars: Variaveis };

/**
 * Lembretes que devem sair agora. Regras:
 * - tipo ligado nas configurações e agendamento confirmado (não cancelado/concluído, sinal pago);
 * - já passou a hora de enviar (início − 24h ou − 3h) e ainda não é tarde demais;
 * - o atendimento ainda não começou;
 * - agendamento criado DEPOIS da hora do lembrete não recebe aquele lembrete
 *   (ex.: marcado com menos de 24h de antecedência não recebe o de 24h; com menos de 3h, nenhum).
 * Quem já foi registrado (`jaTem`, "id:tipo") é ignorado.
 */
export function lembretesDevidos(agenda: Agendamento[], s: Settings, agora: number, jaTem: Set<string>): Devido[] {
  const out: Devido[] = [];
  for (const a of agenda) {
    if (!confirmado(a)) continue;
    const ini = inicioDe(a);
    if (!Number.isFinite(ini) || agora >= ini) continue;
    const criado = Date.parse(a.criadoEm);
    for (const tipo of ["24h", "3h"] as const) {
      if (!ligado(tipo, s) || jaTem.has(`${a.id}:${tipo}`)) continue;
      const { antes, atrasoMax } = REGRAS[tipo];
      const alvo = ini - antes;
      if (agora < alvo || agora > alvo + atrasoMax) continue;
      if (Number.isFinite(criado) && criado > alvo) continue;
      out.push({ agendamento: a, tipo, telefone: normalizarTelefone(a.clienteWhats), texto: montarTexto(modeloDe(tipo, s), a), vars: variaveisDe(a) });
    }
  }
  return out;
}
