import { clientIp, clientePorFone, err, json, makeCookie, onlyDigits, recordFailure, sessaoAtual, sameOrigin, tooManyAttempts } from "@/lib/server/auth";
import { campoDuplicado } from "@/lib/server/clientes";
import { configured, db } from "@/lib/server/db";
import { expirarReservas, listar, type Rec } from "@/lib/server/records";
import { addDays, defaultSettings, precoFinal, slotsDoDia, todayISO, type Adicional, type Agendamento, type Bloqueio, type Servico, type Settings } from "@/lib/domain";

const FORMATOS = ["Quadrada", "Almond", "Stiletto"];
const TAMANHOS = ["Decidir no atendimento", "Curto", "Médio", "Longo", "Extra longo"];

// Cria a reserva. Preço, duração e disponibilidade são recalculados AQUI, no servidor:
// o navegador não decide valor nem horário.
export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  const s = await sessaoAtual(req);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return err("Dados inválidos."); }

  await expirarReservas();
  const [servicos, adicionais, bloqueios, agenda, docs, clientes] = await Promise.all([
    listar("servicos"), listar("adicionais"), listar("bloqueios"), listar("agenda"), listar("doc"), listar("clientes"),
  ]);
  // Sem login: basta nome e celular. O cadastro é criado (ou reaproveitado) pelo celular; o resto do perfil a cliente preenche depois.
  let nomeCli = "", whatsCli = "", sessao: { role: "client"; name: string; phone: string; cadastro: true } | undefined, cookie: string | undefined;
  if (s) {
    const cli = s.phone ? clientes.find((c) => onlyDigits(String(c.whatsapp)) === s.phone) : undefined;
    nomeCli = String(cli?.nome ?? s.name); whatsCli = String(cli?.whatsapp ?? "");
  } else {
    const nome = String(b.nome ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").slice(0, 120);
    const fone = onlyDigits(String(b.celular ?? ""));
    if (nome.length < 2) return err("Informe seu nome.");
    if (fone.length < 10 || fone.length > 13) return err("Informe um celular válido com DDD.");
    const ip = `reserva:${clientIp(req)}`;
    if (await tooManyAttempts([ip], 10)) return err("Muitas tentativas. Tente novamente em alguns minutos.", 429);
    await recordFailure([ip]);
    let row = await clientePorFone(fone);
    let novo = false;
    if (!row) {
      const id = crypto.randomUUID();
      const data = { id, nome, whatsapp: String(b.celular ?? "").slice(0, 20), criadoEm: new Date().toISOString(), criadoPor: "agendamento" };
      const { error } = await db().from("records").insert({ collection: "clientes", id, data, secret: null });
      if (error && !campoDuplicado(error)) return err("Não foi possível salvar seus dados. Tente novamente.", 500);
      row = await clientePorFone(fone);
      novo = !error;
    }
    if (!row) return err("Não foi possível salvar seus dados. Tente novamente.", 500);
    nomeCli = String(row.data.nome ?? nome); whatsCli = String(row.data.whatsapp ?? "");
    // Só quem acabou de criar o cadastro entra direto (para ver o perfil depois). Celular que já tinha cadastro NÃO ganha sessão: ninguém assume a conta de outra pessoa só digitando o número.
    if (novo) {
      const first = nomeCli.split(" ")[0], phone = onlyDigits(whatsCli);
      sessao = { role: "client", name: first, phone, cadastro: true };
      cookie = makeCookie({ role: "client", name: first, phone });
    }
  }

  // no máximo 2 reservas aguardando pagamento por celular (evita travar a agenda sem pagar)
  const fone = (v: unknown) => { const d = onlyDigits(String(v ?? "")); return (d.length === 12 || d.length === 13) && d.startsWith("55") ? d.slice(2) : d; };
  if (!(s?.role === "admin") && whatsCli) {
    const pend = (agenda as unknown as Agendamento[]).filter((a) => a.status === "agendado" && a.pago === "nao" && fone(a.clienteWhats) === fone(whatsCli) && !(a.expira && Date.parse(a.expira) < Date.now()));
    if (pend.length >= 2) return err("Você já tem reservas aguardando pagamento. Conclua o Pix ou aguarde o prazo para reservar outro horário.", 429);
  }
  const sv = (servicos as unknown as Servico[]).find((x) => x.id === b.servicoId && x.ativo);
  if (!sv) return err("Serviço indisponível.");
  const adIds = Array.isArray(b.adicionais) ? (b.adicionais as unknown[]).map(String) : [];
  const ads = (adicionais as unknown as Adicional[]).filter((a) => adIds.includes(a.id));
  const data = String(b.data ?? ""), hora = String(b.hora ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora)) return err("Data ou horário inválidos.");
  // data precisa existir de verdade (sem 2026-13-45), não ser passada e ficar dentro de 1 ano
  const dt = new Date(data + "T12:00:00Z");
  if (isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== data || data < todayISO() || data > addDays(todayISO(), 365)) return err("Escolha uma data válida.");
  const duracao = sv.duracao + ads.reduce((t, a) => t + a.duracao, 0);
  const valor = precoFinal(sv) + ads.reduce((t, a) => t + a.preco, 0);
  const settings = { ...defaultSettings, ...((docs.find((d) => d.id === "settings")?.v as Partial<Settings>) ?? {}) };
  if (!slotsDoDia(data, duracao, agenda as unknown as Agendamento[], bloqueios as unknown as Bloqueio[], undefined, settings).includes(hora)) return err("Esse horário não está mais disponível. Escolha outro.", 409);

  const validade = Math.max(30, settings.validadeMin);
  const formato = FORMATOS.includes(String(b.formato)) ? String(b.formato) : "";
  const tamanho = TAMANHOS.includes(String(b.tamanho)) ? String(b.tamanho) : "";
  const id = crypto.randomUUID();
  const ag: Rec = {
    id, clienteNome: nomeCli, clienteWhats: whatsCli, servicoId: sv.id, servicoNome: sv.nome,
    adicionais: ads.map((a) => a.id), adicionaisNomes: ads.map((a) => a.nome), data, hora, duracao, valor, pago: "nao", status: "agendado",
    fidelidade: sv.fidelidade, criadoEm: new Date().toISOString(), expira: new Date(Date.now() + validade * 60000).toISOString(),
    formato, tamanho, obs: String(b.obs ?? "").trim().slice(0, 500), origem: "site",
  };
  const { data: r, error } = await db().rpc("book_appointment", { p: ag });
  if (error) return err("Não foi possível reservar. Tente novamente.", 500);
  if (r === "conflict") return err("Esse horário acabou de ser reservado. Escolha outro.", 409);
  return json({ ok: true, agendamento: ag, ...(sessao ? { session: sessao } : {}) }, { cookie });
}
