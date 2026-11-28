import "server-only";
import { db } from "./db";
import { onlyDigits, type Sess } from "./auth";

export type Rec = Record<string, unknown> & { id: string };
export const PUBLIC_READ = new Set(["servicos", "adicionais", "bloqueios", "doc"]);
export const ADMIN_ONLY = new Set(["custos", "compras", "clientes"]);
export const COLLECTIONS = new Set(["servicos", "adicionais", "bloqueios", "doc", "custos", "compras", "clientes", "agenda"]);

export async function listar(collection: string): Promise<Rec[]> {
  const { data, error } = await db().from("records").select("data, perfil").eq("collection", collection).order("created_at", { ascending: true });
  if (error) throw error;
  // o perfil mora numa coluna própria; entra na leitura dos cadastros para a tela de edição (somente leitura)
  return ((data ?? []) as { data: Rec; perfil: string }[]).map((r) => (collection === "clientes" ? { ...r.data, perfil: r.perfil } : r.data));
}

/** Libera os horários de reservas de Pix não pagas dentro do prazo (marca como canceladas). */
export async function expirarReservas() {
  const { data } = await db().from("records").select("id, data").eq("collection", "agenda").eq("data->>status", "agendado").eq("data->>pago", "nao");
  const now = Date.now();
  for (const r of (data ?? []) as { id: string; data: Rec }[]) {
    const exp = r.data.expira as string | undefined;
    if (exp && Date.parse(exp) < now) await db().from("records").update({ data: { ...r.data, status: "cancelado", motivo: "Pix não pago no prazo" } }).eq("collection", "agenda").eq("id", r.id);
  }
}

/** Visão pública da agenda: só o necessário para calcular horários livres (sem nome, telefone ou observações). */
export const anonimizar = (a: Rec): Rec => ({
  id: a.id, data: a.data, hora: a.hora, duracao: a.duracao, status: a.status, pago: a.pago, expira: a.expira,
  clienteNome: "", clienteWhats: "", servicoId: "", servicoNome: "", adicionais: [], valor: 0, fidelidade: false, criadoEm: "",
} as Rec);

export function visivelPara(collection: string, rows: Rec[], s: Sess | null): Rec[] | null {
  if (s?.role === "admin") return rows;
  if (PUBLIC_READ.has(collection)) return rows;
  if (collection === "agenda") return rows.map((a) => (s?.phone && onlyDigits(String(a.clienteWhats)) === s.phone ? a : anonimizar(a)));
  if (collection === "clientes" && s?.role === "client") return rows.filter((c) => onlyDigits(String(c.whatsapp)) === s.phone);
  return null;
}
