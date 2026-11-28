import { err, json } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { contaLogada } from "@/lib/server/conta";

// Foto de perfil da própria cliente: JPEG já reduzido no navegador (até ~400 KB), guardado no Storage.
async function gravar(id: string, data: Record<string, unknown>, foto: string | null) {
  const novo = { ...data }; if (foto) novo.foto = foto; else delete novo.foto;
  return db().from("records").update({ data: novo }).eq("collection", "clientes").eq("id", id);
}
const caminhoDe = (url: unknown) => (typeof url === "string" ? /\/site\/(avatars\/[\w.-]+\.jpg)$/.exec(url)?.[1] : undefined);

export async function POST(req: Request) {
  const c = await contaLogada(req, true);
  if ("resp" in c) return c.resp;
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
  const c = await contaLogada(req, true);
  if ("resp" in c) return c.resp;
  const r = await gravar(c.row.id, c.row.data, null);
  if (r.error) return err("Não foi possível remover a foto.", 500);
  const antiga = caminhoDe(c.row.data.foto);
  if (antiga) await db().storage.from("site").remove([antiga]);
  return json({ ok: true });
}
