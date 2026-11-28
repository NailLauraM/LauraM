import { err, isAdmin, json, onlyDigits, sameOrigin, sessaoAtual } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";

// Selos do cartão fidelidade: SOMENTE a administradora altera. O cliente só lê (nunca chega aqui com permissão).
// Guarda um ajuste manual (selosAjuste) somado aos selos automáticos (atendimentos pagos em serviço participante).
export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  if (!isAdmin(await sessaoAtual(req))) return err("Acesso negado.", 403);
  let b: { id?: unknown; selos?: unknown };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const id = String(b.id ?? "");
  if (!id || id.length > 80 || typeof b.selos !== "number" || !Number.isInteger(b.selos)) return err("Dados inválidos.");

  const { data: alvo } = await db().from("records").select("data").eq("collection", "clientes").eq("id", id).maybeSingle();
  if (!alvo) return err("Cadastro não encontrado.", 404);
  const cad = (alvo as { data: Record<string, unknown> }).data;

  const { data: doc } = await db().from("records").select("data").eq("collection", "doc").eq("id", "settings").maybeSingle();
  const metaRaw = Number((doc as { data?: { v?: { fidelidadeMeta?: number } } } | null)?.data?.v?.fidelidadeMeta);
  const meta = Math.min(30, Math.max(1, Number.isFinite(metaRaw) ? Math.trunc(metaRaw) : 10));
  const selos = Math.max(0, Math.min(meta, b.selos));

  const { data: ag } = await db().from("records").select("data").eq("collection", "agenda").eq("data->>fidelidade", "true").eq("data->>pago", "total").neq("data->>status", "cancelado");
  const whats = onlyDigits(String(cad.whatsapp ?? ""));
  const auto = ((ag ?? []) as { data: { clienteWhats?: string } }[]).filter((r) => onlyDigits(String(r.data.clienteWhats ?? "")) === whats).length;

  const { error } = await db().from("records").update({ data: { ...cad, selosAjuste: selos - auto } }).eq("collection", "clientes").eq("id", id);
  if (error) return err("Não foi possível alterar os selos.", 500);
  return json({ ok: true, selos });
}
