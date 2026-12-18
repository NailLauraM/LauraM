import { corpoGrande, err, isAdmin, json, sameOrigin, sessaoAtual } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";

// Envio de imagens do site (somente a administradora). Aceita apenas JPEG até ~1,5 MB, já reduzido no navegador.
export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  if (!isAdmin(await sessaoAtual(req))) return err("Acesso negado.", 403);
  if (corpoGrande(req, 2_500_000)) return err("Imagem grande demais.", 413);
  const { dataUrl } = (await req.json().catch(() => ({}))) as { dataUrl?: string };
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl ?? "");
  if (!m) return err("Imagem inválida.");
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length > 1_500_000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return err("Imagem inválida ou grande demais.", 413);
  const path = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.jpg`;
  const { error } = await db().storage.from("site").upload(path, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) return err("Não foi possível enviar a imagem.", 500);
  return json({ url: db().storage.from("site").getPublicUrl(path).data.publicUrl });
}
