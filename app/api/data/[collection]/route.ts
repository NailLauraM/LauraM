import { err, isAdmin, json, sameOrigin, sessaoAtual } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { COLLECTIONS, expirarReservas, listar, visivelPara, type Rec } from "@/lib/server/records";
import { reiniciarLembretes } from "@/lib/server/lembretes";
import { campoDuplicado, campoEmUso, MSG_DUPLICADO, senhaDoCliente, validarCliente } from "@/lib/server/clientes";

type Ctx = { params: Promise<{ collection: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { collection } = await params;
  if (!COLLECTIONS.has(collection)) return err("Coleção desconhecida.", 404);
  if (!configured()) return err("Serviço indisponível.", 503);
  if (collection === "agenda") await expirarReservas();
  const rows = visivelPara(collection, await listar(collection), await sessaoAtual(req));
  if (!rows) return err("Acesso negado.", 403);
  return json({ rows });
}

// Alterações em lote (somente a administradora). Nunca apaga nada que não foi pedido explicitamente.
export async function PUT(req: Request, { params }: Ctx) {
  const { collection } = await params;
  if (!COLLECTIONS.has(collection)) return err("Coleção desconhecida.", 404);
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  if (!isAdmin(await sessaoAtual(req))) return err("Acesso negado.", 403);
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
      const dup0 = await campoEmUso(v.data, rec.id);
      if (dup0) return err(MSG_DUPLICADO[dup0], 409);
      const { data: ex } = await db().from("records").select("data").eq("collection", "clientes").eq("id", rec.id).maybeSingle();
      const antes = (ex as { data: Rec } | null)?.data;
      // foto e origem do cadastro continuam como estavam; o perfil só muda em /api/admin/perfil
      data = { ...v.data, id: rec.id, criadoEm: (antes?.criadoEm as string) ?? (rec.criadoEm as string) ?? new Date().toISOString(),
        ...(antes?.foto ? { foto: antes.foto } : {}), ...(typeof antes?.selosAjuste === "number" ? { selosAjuste: antes.selosAjuste } : {}), ...(antes?.criadoPor ? { criadoPor: antes.criadoPor } : {}) } as Rec;
      // a senha só é (re)definida em cadastro novo ou se a data de nascimento mudou; editar outros dados NÃO apaga a senha que a cliente escolheu
      if (v.data.nascimento && (!antes || antes.nascimento !== v.data.nascimento)) secret = await senhaDoCliente(String(v.data.nascimento));
    }
    if (collection === "agenda" && !(rec.data && rec.hora && rec.duracao)) return err("Agendamento incompleto.");
    let remarcado = false;
    if (collection === "agenda") {
      const { data: ex } = await db().from("records").select("data").eq("collection", "agenda").eq("id", rec.id).maybeSingle();
      const antes = (ex as { data: Rec } | null)?.data;
      remarcado = !!antes && (antes.data !== rec.data || antes.hora !== rec.hora);
    }
    const row: Record<string, unknown> = { collection, id: rec.id, data };
    if (secret) row.secret = secret;
    const { error } = await db().from("records").upsert(row, { onConflict: "collection,id" });
    if (error) return campoDuplicado(error) ? err(MSG_DUPLICADO[campoDuplicado(error)!], 409) : err("Não foi possível salvar.", 500);
    if (remarcado) await reiniciarLembretes(rec.id).catch((e) => console.error("reiniciar lembretes", e));
  }
  if (remove.length) {
    const { error } = await db().from("records").delete().eq("collection", collection).in("id", remove);
    if (error) return err("Não foi possível excluir.", 500);
  }
  return json({ ok: true });
}
