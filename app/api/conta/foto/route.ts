import { corpoGrande, err, isAdmin, json, recordFailure, sameOrigin, sessaoAtual, tooManyAttempts } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { contaLogada } from "@/lib/server/conta";

// Foto de perfil da própria cliente: JPEG já reduzido no navegador (até ~400 KB), guardado no Storage.
async function gravar(id: string, data: Record<string, unknown>, foto: string | null) {
  const novo = { ...data }; if (foto) novo.foto = foto; else delete novo.foto;
  return db().from("records").update({ data: novo }).eq("collection", "clientes").eq("id", id);
}
const caminhoDe = (url: unknown) => (typeof url === "string" ? /\/site\/(avatars\/[\w.-]+\.jpg)$/.exec(url)?.[1] : undefined);

// A administradora principal (Laura) não tem cadastro de cliente: a foto dela fica no documento "perfil-admin".
async function principal(req: Request) {
  if (!configured() || !sameOrigin(req)) return null;
  const s = await sessaoAtual(req);
  return isAdmin(s) && !s?.phone ? s : null;
}
async function fotoAdmin(): Promise<string | undefined> {
  const { data } = await db().from("records").select("data").eq("collection", "doc").eq("id", "perfil-admin").maybeSingle();
  const f = (data as { data?: { foto?: string } } | null)?.data?.foto; return typeof f === "string" ? f : undefined;
}
const gravarAdmin = (foto: string | null) => db().from("records").upsert({ collection: "doc", id: "perfil-admin", data: { id: "perfil-admin", ...(foto ? { foto } : {}) } }, { onConflict: "collection,id" });

function lerJpeg(dataUrl: unknown): Buffer | null {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(typeof dataUrl === "string" ? dataUrl : "");
  if (!m) return null;
  const bytes = Buffer.from(m[1], "base64");
  return bytes.length > 400_000 || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 ? null : bytes;
}

export async function POST(req: Request) {
  if (corpoGrande(req, 700_000)) return err("Imagem grande demais.", 413);
  if (await principal(req)) {
    const { dataUrl } = (await req.json().catch(() => ({}))) as { dataUrl?: string };
    const bytes = lerJpeg(dataUrl);
    if (!bytes) return err("Imagem inválida ou grande demais.", 413);
    const path = `avatars/laura-${Date.now()}.jpg`;
    const { error } = await db().storage.from("site").upload(path, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (error) return err("Não foi possível enviar a foto.", 500);
    const url = db().storage.from("site").getPublicUrl(path).data.publicUrl;
    const antiga = caminhoDe(await fotoAdmin());
    const r = await gravarAdmin(url);
    if (r.error) return err("Não foi possível salvar a foto.", 500);
    if (antiga) await db().storage.from("site").remove([antiga]);
    return json({ ok: true, foto: url });
  }
  const c = await contaLogada(req, true);
  if ("resp" in c) return c.resp;
  const limite = `foto:${c.row.id}`; // no máximo 10 envios por 15 min por cliente (evita encher o armazenamento)
  if (await tooManyAttempts([limite], 10)) return err("Muitos envios de foto. Tente novamente em alguns minutos.", 429);
  await recordFailure([limite]);
  const { dataUrl } = (await req.json().catch(() => ({}))) as { dataUrl?: string };
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl ?? "");
  if (!m) return err("Imagem inválida.");
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length > 400_000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return err("Imagem inválida ou grande demais.", 413);
  const path = `avatars/${c.row.id.replace(/[^\w-]/g, "").slice(0, 40)}-${Date.now()}.jpg`;
  const { error } = await db().storage.from("site").upload(path, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) return err("Não foi possível enviar a foto.", 500);
  const url = db().storage.from("site").getPublicUrl(path).data.publicUrl;
  const r = await gravar(c.row.id, c.row.data, url);
  if (r.error) return err("Não foi possível salvar a foto.", 500);
  const antiga = caminhoDe(c.row.data.foto); // apaga a foto anterior (só dentro de avatars/)
  if (antiga) await db().storage.from("site").remove([antiga]);
  return json({ ok: true, foto: url });
}

export async function DELETE(req: Request) {
  if (await principal(req)) {
    const antiga = caminhoDe(await fotoAdmin());
    const r = await gravarAdmin(null);
    if (r.error) return err("Não foi possível remover a foto.", 500);
    if (antiga) await db().storage.from("site").remove([antiga]);
    return json({ ok: true });
  }
  const c = await contaLogada(req, true);
  if ("resp" in c) return c.resp;
  const r = await gravar(c.row.id, c.row.data, null);
  if (r.error) return err("Não foi possível remover a foto.", 500);
  const antiga = caminhoDe(c.row.data.foto);
  if (antiga) await db().storage.from("site").remove([antiga]);
  return json({ ok: true });
}
