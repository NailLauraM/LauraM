// Regras das mensagens automáticas por WhatsApp (funções puras, sem banco).
// Fuso do studio: America/Fortaleza (UTC-3, sem horário de verão).
import type { Agendamento } from "./domain";

export type Gatilho = "pagamento" | "antes" | "depois";
/** Mensagem automática configurável pela administradora (guardada em doc/mensagens). */
export type Mensagem = {
  id: string; nome: string; ativo: boolean; gatilho: Gatilho;
  /** minutos antes do início ("antes") ou depois do fim do atendimento ("depois"); ignorado em "pagamento" */
  minutosAntes: number;
  texto: string;
  /** nome do modelo (template) aprovado na Meta para esta mensagem */
  modeloMeta: string;
};

export const MENSAGENS_PADRAO: Mensagem[] = [
  { id: "pagamento", nome: "Pagamento confirmado", ativo: true, gatilho: "pagamento", minutosAntes: 0, modeloMeta: "pagamento_confirmado",
    texto: "Oi, {nome}! 💖 Recebemos o pagamento do seu sinal ({sinal}) e seu horário está reservado: {servico}, {dia}, {data} às {hora}. Qualquer dúvida é só chamar. Até lá!" },
  { id: "antes-1440", nome: "Lembrete 1 dia antes", ativo: true, gatilho: "antes", minutosAntes: 1440, modeloMeta: "lembrete_1_dia",
    texto: "Oi, {nome}! 💅 Lembrete do seu horário amanhã, {data} às {hora}, para {servico}. Te espero! Se precisar remarcar, é só me avisar." },
  { id: "antes-180", nome: "Lembrete 3 horas antes", ativo: true, gatilho: "antes", minutosAntes: 180, modeloMeta: "lembrete_3_horas",
    texto: "Oi, {nome}! Daqui a pouco é o seu horário: hoje às {hora}, para {servico}. Te espero! 💖" },
];

/** Exemplo pronto para pedir avaliação depois do atendimento (adicionado pelo botão no painel). */
export const MENSAGEM_AVALIACAO: Omit<Mensagem, "id"> = {
  nome: "Pedir avaliação", ativo: false, gatilho: "depois", minutosAntes: 120, modeloMeta: "pedido_avaliacao",
  texto: "Oi, {nome}! 💖 Obrigada por vir ao studio hoje! Sua opinião é muito importante para mim. Pode avaliar seu atendimento em poucos segundos? {avaliacao} Muito obrigada!",
};

export const VARIAVEIS = [
  { k: "nome", d: "primeiro nome da cliente" }, { k: "servico", d: "serviço" }, { k: "dia", d: "dia da semana" },
  { k: "data", d: "data (dd/mm/aaaa)" }, { k: "hora", d: "hora" }, { k: "valor", d: "valor total" }, { k: "sinal", d: "sinal pago" },
  { k: "avaliacao", d: "link de avaliação (Configurações)" },
] as const;
export type Variaveis = Record<(typeof VARIAVEIS)[number]["k"], string>;

const HORA = 3600_000, MIN = 60_000;
/** Início do atendimento como instante absoluto. */
export const inicioDe = (a: Pick<Agendamento, "data" | "hora">) => Date.parse(`${a.data}T${a.hora}:00-03:00`);
/** Até quando um lembrete atrasado ainda vale (se o agendador ficar fora do ar): 1/4 da antecedência, entre 15 min e 6 h. */
export const ATRASO_DEPOIS = 12 * HORA;
export const atrasoMax = (minutosAntes: number) => Math.min(6 * HORA, Math.max(15 * MIN, (minutosAntes * MIN) / 4));

/** Só agendamentos vivos e confirmados (sinal ou total pago) recebem mensagens. */
export const confirmado = (a: Agendamento) => a.status === "agendado" && (a.pago === "sinal" || a.pago === "total");

/** Celular brasileiro em formato internacional (+5585999999999). Devolve null se não parecer válido. */
export function normalizarTelefone(v: string): string | null {
  let d = String(v ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (!/^55\d{10,11}$/.test(d)) return null;
  return "+" + d;
}

const brl = (n: unknown) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export function variaveisDe(a: Pick<Agendamento, "clienteNome" | "servicoNome" | "data" | "hora"> & Partial<Pick<Agendamento, "valor">> & { sinal?: unknown }, avaliacao = ""): Variaveis {
  return {
    avaliacao,
    nome: String(a.clienteNome ?? "").trim().split(/\s+/)[0] ?? "", servico: a.servicoNome, dia: DIAS[new Date(a.data + "T12:00:00Z").getUTCDay()] ?? "",
    data: a.data.split("-").reverse().join("/"), hora: a.hora, valor: brl(a.valor), sinal: brl(a.sinal),
  };
}

const chave = (t: string) => t.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** {nome} ou {{nome}} (aceita espaços, maiúsculas e acentos: { Serviço }). Qualquer outra coisa entre chaves, como {1} ou {{1}}, é inválida. */
const MARCADOR = /\{\{([^{}]*)\}\}|\{([^{}]*)\}/g;
const nomeVariavel = (bruto: string): keyof Variaveis | null => { const k = chave(bruto); return VARIAVEIS.some((v) => v.k === k) ? (k as keyof Variaveis) : null; };

/** Marcadores entre chaves que não são variáveis conhecidas (ex.: "{1}", "{{1}}", "{cliente}"), na ordem em que aparecem. */
export function marcadoresInvalidos(texto: string): string[] {
  const out: string[] = [];
  for (const m of texto.matchAll(MARCADOR)) if (!nomeVariavel(m[1] ?? m[2])) out.push(m[0]);
  return out;
}

/** Troca {nome}, {servico}... no texto. Marcador inválido fica como está (a mensagem com marcador inválido não é enviada). */
export const montarTexto = (modelo: string, v: Variaveis) => modelo.replace(MARCADOR, (m, d: string | undefined, u: string | undefined) => { const k = nomeVariavel(d ?? u ?? ""); return k ? v[k] : m; }).trim();

/** Limpa o texto para a Meta: quebras de linha padrão, sem espaço no fim das linhas e no máximo uma linha em branco seguida. */
const limpar = (t: string) => t.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

/**
 * Texto para cadastrar como modelo na Meta: cada variável vira {{1}}, {{2}}... na ordem em que aparece
 * (uma repetida ganha um número novo), e `ordem` diz qual variável vai em cada número na hora do envio.
 * A numeração e `ordem` saem da mesma passada, então sempre correspondem.
 */
export function paraMeta(texto: string): { corpo: string; ordem: (keyof Variaveis)[]; avisos: string[] } {
  const ordem: (keyof Variaveis)[] = []; const avisos: string[] = [];
  const corpo = limpar(texto).replace(MARCADOR, (m, d: string | undefined, u: string | undefined) => {
    const k = nomeVariavel(d ?? u ?? "");
    if (!k) { avisos.push(`"${m}" não é uma variável válida. Use nomes como {nome}, {data}, {hora} (os botões abaixo do texto inserem certo). Enquanto estiver assim, a mensagem não é enviada.`); return `‹corrija: ${m.replace(/[{}]/g, "")}›`; }
    ordem.push(k); return `{{${ordem.length}}}`;
  });
  if (/^\{\{\d+\}\}/.test(corpo) || /\{\{\d+\}\}\s*$/.test(corpo)) avisos.push("A Meta não aceita variável no começo ou no fim do texto.");
  if (/\t|[ ]{5,}/.test(corpo)) avisos.push("A Meta não aceita tabulação nem 5 espaços seguidos.");
  if (corpo.length > 1024) avisos.push("Texto acima de 1024 caracteres.");
  return { corpo, ordem, avisos };
}

export type Devido = { agendamento: Agendamento; mensagem: Mensagem; telefone: string | null; texto: string; vars: Variaveis; ordem: (keyof Variaveis)[] };
/** Mensagem que usa {avaliacao} sem link configurado não é enviada (sairia um texto quebrado). */
const usaAvaliacao = (m: Mensagem) => paraMeta(m.texto).ordem.includes("avaliacao");
const montarDevido = (a: Agendamento, m: Mensagem, avaliacao: string): Devido | null => {
  if (marcadoresInvalidos(m.texto).length) return null; // texto com marcador quebrado ({1}, {{1}}...) nunca é enviado
  if (usaAvaliacao(m) && !avaliacao.trim()) return null;
  const vars = variaveisDe(a, avaliacao.trim());
  return { agendamento: a, mensagem: m, telefone: normalizarTelefone(a.clienteWhats), texto: montarTexto(m.texto, vars), vars, ordem: paraMeta(m.texto).ordem };
};

/**
 * Mensagens "antes" e "depois do atendimento" que devem sair agora. Regras:
 * - mensagem ligada e agendamento com sinal pago e não cancelado;
 * - "antes": só agendamentos ainda "agendado", depois da hora (início − tempo) e antes do início; agendamento criado
 *   DEPOIS da hora do lembrete não recebe aquele lembrete (marcado com menos de 24h: só o de 3h; com menos de 3h: nenhum);
 * - "depois": vale também para atendimento marcado como concluído; sai quando passa (fim + tempo) e até 12h depois;
 * - já registrados (`jaTem`, "idAgendamento:idMensagem") são ignorados, então cada mensagem sai uma única vez.
 */
export function mensagensAgendadasDevidas(agenda: Agendamento[], msgs: Mensagem[], agora: number, jaTem: Set<string>, avaliacao = ""): Devido[] {
  const out: Devido[] = [];
  for (const a of agenda) {
    if (a.status === "cancelado" || !(a.pago === "sinal" || a.pago === "total")) continue;
    const ini = inicioDe(a);
    if (!Number.isFinite(ini)) continue;
    const criado = Date.parse(a.criadoEm);
    for (const m of msgs) {
      if (!m.ativo || !(m.minutosAntes > 0) || jaTem.has(`${a.id}:${m.id}`)) continue;
      let d: Devido | null = null;
      if (m.gatilho === "antes") {
        if (a.status !== "agendado" || agora >= ini) continue;
        const alvo = ini - m.minutosAntes * MIN;
        if (agora < alvo || agora > alvo + atrasoMax(m.minutosAntes)) continue;
        if (Number.isFinite(criado) && criado > alvo) continue;
        d = montarDevido(a, m, avaliacao);
      } else if (m.gatilho === "depois") {
        const alvo = ini + (Number(a.duracao) || 0) * MIN + m.minutosAntes * MIN;
        if (agora < alvo || agora > alvo + ATRASO_DEPOIS) continue;
        d = montarDevido(a, m, avaliacao);
      }
      if (d) out.push(d);
    }
  }
  return out;
}

/** Mensagens "pagamento confirmado" para um agendamento recém-pago (o atendimento ainda não pode ter começado). */
export function mensagensPagamento(a: Agendamento, msgs: Mensagem[], agora: number, avaliacao = ""): Devido[] {
  if (!confirmado(a) || !(inicioDe(a) > agora)) return [];
  return msgs.filter((m) => m.gatilho === "pagamento" && m.ativo).map((m) => montarDevido(a, m, avaliacao)).filter((d): d is Devido => !!d);
}

/** Lê a lista salva (doc/mensagens) ou usa o padrão; ignora itens malformados. */
export function lerMensagens(raw: unknown): Mensagem[] {
  if (!Array.isArray(raw)) return MENSAGENS_PADRAO;
  return raw.filter((m): m is Mensagem => !!m && typeof m.id === "string" && typeof m.texto === "string" && (m.gatilho === "pagamento" || m.gatilho === "antes" || m.gatilho === "depois"))
    .map((m) => ({ ...m, ativo: m.ativo !== false, minutosAntes: Number(m.minutosAntes) || 0, nome: String(m.nome ?? ""), modeloMeta: String(m.modeloMeta ?? "") }));
}
