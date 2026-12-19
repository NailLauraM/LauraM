export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** Preço efetivamente cobrado: promocional (se válido) ou o normal. */
export const precoFinal = (s: { preco: number; promo?: number }) => (s.promo && s.promo > 0 && s.promo < s.preco ? s.promo : s.preco);
export const temPromo = (s: { preco: number; promo?: number }) => precoFinal(s) < s.preco;
export const num = (v: string) => { const n = parseFloat(String(v).replace(/\./g, "").replace(",", ".")); return isNaN(n) ? 0 : n; };
export const todayISO = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
export const monthISO = (d = todayISO()) => d.slice(0, 7);
export const fmtDate = (iso: string) => iso ? iso.split("-").reverse().join("/") : "";
export const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
export const DIAS = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
export const addDays = (iso: string, n: number) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
export const dow = (iso: string) => new Date(iso + "T12:00:00").getDay();

export type Servico = { id: string; nome: string; preco: number; /** valor promocional opcional (> 0 e < preco) */ promo?: number; duracao: number; /** breve descrição do que o serviço inclui (opcional) */ descricao?: string; fidelidade: boolean; ativo: boolean; foto?: string; /** posição na lista (menor aparece primeiro); ausente = fim */ ordem?: number };
export type Adicional = { id: string; nome: string; preco: number; duracao: number; foto?: string };
export type Agendamento = {
  id: string; clienteNome: string; clienteWhats: string; servicoId: string; servicoNome: string; adicionais: string[];
  data: string; hora: string; duracao: number; valor: number; pago: "nao" | "sinal" | "total"; status: "agendado" | "concluido" | "cancelado"; fidelidade: boolean; criadoEm: string;
  expira?: string; sinal?: number; pagoEm?: string; formato?: string; tamanho?: string; obs?: string; origem?: "site" | "painel"; adicionaisNomes?: string[];
  /** pagamento antes de "Concluir atendimento"; usado por "Retomar" para desfazer */
  pagoAntes?: "nao" | "sinal" | "total";
};
export type Bloqueio = { id: string; inicio: string; fim: string; motivo: string };
export type Custo = { id: string; descricao: string; valor: number; tipo: "fixo" | "variavel"; data: string };
export type Compra = { id: string; item: string; feito: boolean };
export type Settings = {
  instagram: string; whatsapp: string; whatsappMsg: string; whatsappMsgFidelidade: string; fidelidadeMeta: number;
  sinalTipo: "percentual" | "fixo"; sinalValor: number; validadeMin: number; pixContingencia: string; textoQr: string;
  mpAmbiente: "teste" | "producao"; descricaoFatura: string;
  /** link para a cliente avaliar o atendimento (ex.: Google Meu Negócio); usado na variável {avaliacao} das mensagens */
  linkAvaliacao: string;
  /** funcionamento por dia da semana (0 = domingo ... 6 = sábado); ausente = todos os dias, das 8h às 18h */
  horarios?: HorarioDia[];
  /** pausa diária (ex.: almoço); vazio = sem pausa */
  almocoInicio?: string; almocoFim?: string;
};
export type HorarioDia = { aberto: boolean; abre: string; fecha: string };

export const defaultSettings: Settings = {
  instagram: "nails.bylauramelo",
  whatsapp: "5585981073215",
  whatsappMsg: "Olá, Laura! Gostaria de falar sobre um atendimento.",
  whatsappMsgFidelidade: "Olá, Laura! Completei meu cartão fidelidade e gostaria de resgatar meu presente.",
  fidelidadeMeta: 10,
  mpAmbiente: "teste", descricaoFatura: "LAURA NAILS",
  sinalTipo: "percentual", sinalValor: 50, validadeMin: 30, pixContingencia: "",
  linkAvaliacao: "",
  almocoInicio: "12:00", almocoFim: "13:00",
  textoQr: "Envie o sinal de {valor} via Pix e encaminhe o comprovante para nosso WhatsApp.",
};

/** Serviços na ordem escolhida pela administradora (estável: sem `ordem` ficam no fim, na ordem de cadastro). */
export const ordenarServicos = (l: Servico[]): Servico[] =>
  l.map((s, i) => ({ s, i })).sort((a, b) => (a.s.ordem ?? Infinity) - (b.s.ordem ?? Infinity) || a.i - b.i).map((x) => x.s);

export const defaultServicos: Servico[] = [
  { id: "sv1", nome: "Esmaltação em gel", preco: 80, duracao: 60, fidelidade: true, ativo: true },
  { id: "sv2", nome: "Alongamento em gel", preco: 150, duracao: 150, fidelidade: true, ativo: true },
  { id: "sv3", nome: "Manutenção", preco: 110, duracao: 120, fidelidade: false, ativo: true },
];
export const defaultAdicionais: Adicional[] = [
  { id: "ad1", nome: "Nail art simples", preco: 20, duracao: 20 },
  { id: "ad2", nome: "Decoração com pedrarias", preco: 30, duracao: 30 },
];

export const K = {
  servicos: "laura:servicos", adicionais: "laura:adicionais", agenda: "laura:agenda", bloqueios: "laura:bloqueios",
  custos: "laura:custos", compras: "laura:compras", settings: "laura:settings", mensagens: "laura:mensagens",
};

export const horaAgora = () => new Date().toLocaleTimeString("sv-SE", { timeZone: "America/Fortaleza", hour12: false }).slice(0, 5);
export const TODOS_HORARIOS = Array.from({ length: 20 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
export const horarioPadrao = (): HorarioDia[] => Array.from({ length: 7 }, () => ({ aberto: true, abre: "08:00", fecha: "18:00" }));

const toMin = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3);
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const horaOk = (h: unknown): h is string => typeof h === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
export type Funcionamento = Pick<Settings, "horarios" | "almocoInicio" | "almocoFim">;

/** Abre/fecha e pausa de um dia, conforme as configurações (sem configuração: 8h às 18h com almoço 12h às 13h). */
export function funcionamentoDoDia(cfg: Funcionamento | undefined, data: string) {
  const d = cfg?.horarios?.[dow(data)];
  let abre = 8 * 60, fecha = 18 * 60, aberto = true;
  if (d) { aberto = d.aberto !== false; if (horaOk(d.abre)) abre = toMin(d.abre); if (horaOk(d.fecha)) fecha = toMin(d.fecha); }
  if (fecha <= abre) aberto = false;
  const ini = cfg?.almocoInicio ?? "12:00", fim = cfg?.almocoFim ?? "13:00";
  const pausa: [number, number] | null = horaOk(ini) && horaOk(fim) && toMin(fim) > toMin(ini) ? [toMin(ini), toMin(fim)] : null;
  return { aberto, abre, fecha, pausa };
}

/** Todos os horários (de 30 em 30 min) do dia, do que abre até o que fecha; vazio se fechado. */
export function horariosDoDia(cfg: Funcionamento | undefined, data: string): string[] {
  const f = funcionamentoDoDia(cfg, data);
  if (!f.aberto) return [];
  const out: string[] = [];
  for (let m = f.abre; m < f.fecha; m += 30) out.push(hhmm(m));
  return out;
}

/** Reservas do site que não foram pagas dentro do prazo deixam de segurar o horário. */
const segura = (a: Agendamento) => a.status !== "cancelado" && !(a.pago === "nao" && a.expira && Date.parse(a.expira) < Date.now());

export function slotsDoDia(data: string, duracao: number, agenda: Agendamento[], bloqueios: Bloqueio[], ignoreId?: string, cfg?: Funcionamento) {
  if (bloqueios.some((b) => data >= b.inicio && data <= b.fim)) return [];
  const f = funcionamentoDoDia(cfg, data);
  if (!f.aberto) return [];
  const busy = agenda.filter((a) => a.data === data && segura(a) && a.id !== ignoreId).map((a) => [toMin(a.hora), toMin(a.hora) + a.duracao]);
  const agora = data === todayISO() ? toMin(horaAgora()) : -1;
  const out: string[] = [];
  for (let m = f.abre; m + duracao <= f.fecha; m += 30) {
    const end = m + duracao;
    if (m <= agora) continue;
    if (f.pausa && m < f.pausa[1] && end > f.pausa[0]) continue; // pausa (almoço)
    if (busy.some(([s, e]) => m < e && end > s)) continue;
    out.push(hhmm(m));
  }
  return out;
}

/** Selos do cartão fidelidade: atendimentos pagos em serviço participante + ajuste manual da administradora (pode ser negativo). */
export function totalSelos(agenda: Agendamento[], ajuste: unknown, meta: number): number {
  const auto = agenda.filter((a) => a.fidelidade && a.pago === "total" && a.status !== "cancelado").length;
  const adj = typeof ajuste === "number" && Number.isFinite(ajuste) ? Math.trunc(ajuste) : 0;
  return Math.max(0, Math.min(Math.max(1, meta), auto + adj));
}
