import { err, json, onlyDigits, sessaoAtual, sameOrigin } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { expirarReservas, listar, type Rec } from "@/lib/server/records";
import { defaultSettings, slotsDoDia, type Adicional, type Agendamento, type Bloqueio, type Servico, type Settings } from "@/lib/domain";

const FORMATOS = ["Quadrada", "Quadrada oval", "Bailarina", "Oval", "Almond", "Stiletto"];
const TAMANHOS = ["Decidir no atendimento", "Curto", "Médio", "Longo", "Extra longo"];

// Cria a reserva. Preço, duração e disponibilidade são recalculados AQUI, no servidor:
// o navegador não decide valor nem horário.
export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  const s = await sessaoAtual(req);
  if (!s || (s.role !== "client" && s.role !== "admin")) return err("Faça login para agendar.", 401);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return err("Dados inválidos."); }

  await expirarReservas();
  const [servicos, adicionais, bloqueios, agenda, docs, clientes] = await Promise.all([
    listar("servicos"), listar("adicionais"), listar("bloqueios"), listar("agenda"), listar("doc"), listar("clientes"),
  ]);
  const sv = (servicos as unknown as Servico[]).find((x) => x.id === b.servicoId && x.ativo);
  if (!sv) return err("Serviço indisponível.");
  const adIds = Array.isArray(b.adicionais) ? (b.adicionais as unknown[]).map(String) : [];
  const ads = (adicionais as unknown as Adicional[]).filter((a) => adIds.includes(a.id));
  const data = String(b.data ?? ""), hora = String(b.hora ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora)) return err("Data ou horário inválidos.");
  const duracao = sv.duracao + ads.reduce((t, a) => t + a.duracao, 0);
  const valor = sv.preco + ads.reduce((t, a) => t + a.preco, 0);
  if (!slotsDoDia(data, duracao, agenda as unknown as Agendamento[], bloqueios as unknown as Bloqueio[]).includes(hora)) return err("Esse horário não está mais disponível. Escolha outro.", 409);

  const settings = { ...defaultSettings, ...((docs.find((d) => d.id === "settings")?.v as Partial<Settings>) ?? {}) };
  const validade = Math.max(30, settings.validadeMin);
  const cli = clientes.find((c) => onlyDigits(String(c.whatsapp)) === s.phone);
  const formato = FORMATOS.includes(String(b.formato)) ? String(b.formato) : "";
  const tamanho = TAMANHOS.includes(String(b.tamanho)) ? String(b.tamanho) : "";
  const id = crypto.randomUUID();
  const ag: Rec = {
    id, clienteNome: String(cli?.nome ?? s.name), clienteWhats: String(cli?.whatsapp ?? ""), servicoId: sv.id, servicoNome: sv.nome,
    adicionais: ads.map((a) => a.id), adicionaisNomes: ads.map((a) => a.nome), data, hora, duracao, valor, pago: "nao", status: "agendado",
    fidelidade: sv.fidelidade, criadoEm: new Date().toISOString(), expira: new Date(Date.now() + validade * 60000).toISOString(),
    formato, tamanho, obs: String(b.obs ?? "").trim().slice(0, 500), origem: "site",
  };
  const { data: r, error } = await db().rpc("book_appointment", { p: ag });
  if (error) return err("Não foi possível reservar. Tente novamente.", 500);
  if (r === "conflict") return err("Esse horário acabou de ser reservado. Escolha outro.", 409);
  return json({ ok: true, agendamento: ag });
}
