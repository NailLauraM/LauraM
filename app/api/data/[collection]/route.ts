import { err, isAdmin, json, readSession, sameOrigin } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { COLLECTIONS, expirarReservas, listar, visivelPara, type Rec } from "@/lib/server/records";
import { senhaDoCliente, validarCliente } from "@/lib/server/clientes";

type Ctx = { params: Promise<{ collection: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { collection } = await params;
  if (!COLLECTIONS.has(collection)) return err("Coleção desconhecida.", 404);
  if (!configured()) return err("Serviço indisponível.", 503);
  if (collection === "agenda") await expirarReservas();
  const rows = visivelPara(collection, await listar(collection), readSession(req));
  if (!rows) return err("Acesso negado.", 403);
  return json({ rows });
}

// Alterações em lote (somente a administradora). Nunca apaga nada que não foi pedido explicitamente.
export async function PUT(req: Request, { params }: Ctx) {
  const { collection } = await params;
  if (!COLLECTIONS.has(collection)) return err("Coleção desconhecida.", 404);
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  if (!isAdmin(readSession(req))) return err("Acesso negado.", 403);
  let b: { upsert?: Rec[]; remove?: string[] };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const upsert = Array.isArray(b.upsert) ? b.upsert.slice(0, 200) : [];
  const remove = Array.isArray(b.remove) ? b.remove.map(String).slice(0, 200) : [];
  if (JSON.stringify(upsert).length > 400_000) return err("Dados grandes demais.", 413);

  for (const rec of upsert) {
    if (!rec || typeof rec.id !== "string" || !rec.id || rec.id.length > 80) return err("Registro sem identificador.");
    let data: Rec = rec;
    let secret: string | undefined;
    if (collection === "clientes") {
      const v = validarCliente(rec);
      if (!v.ok) return err(v.erro);
      data = { ...v.data, id: rec.id, criadoEm: (rec.criadoEm as string) ?? new Date().toISOString() } as Rec;
      secret = await senhaDoCliente(String(v.data.nascimento));
    }
    if (collection === "agenda" && !(rec.data && rec.hora && rec.duracao)) return err("Agendamento incompleto.");
    const row: Record<string, unknown> = { collection, id: rec.id, data };
    if (secret) row.secret = secret;
    const { error } = await db().from("records").upsert(row, { onConflict: "collection,id" });
    if (error) return error.code === "23505" ? err("Este WhatsApp já está cadastrado.", 409) : err("Não foi possível salvar.", 500);
  }
  if (remove.length) {
    const { error } = await db().from("records").delete().eq("collection", collection).in("id", remove);
    if (error) return err("Não foi possível excluir.", 500);
  }
  return json({ ok: true });
}
