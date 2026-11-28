import { clientIp, err, json, recordFailure, sameOrigin, tooManyAttempts } from "@/lib/server/auth";
import { configured } from "@/lib/server/db";
import { campoEmUso, MSG_DUPLICADO } from "@/lib/server/clientes";

// Usado pelo cadastro passo a passo para avisar já na etapa de contato (e-mail, WhatsApp, Instagram). Limitado por IP.
export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  let b: { email?: unknown; whatsapp?: unknown; instagram?: unknown; exceto?: unknown };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const key = `emailchk:${clientIp(req)}`;
  if (await tooManyAttempts([key], 40)) return err("Muitas tentativas. Tente novamente em alguns minutos.", 429);
  await recordFailure([key]);
  const exceto = typeof b.exceto === "string" ? b.exceto.slice(0, 80) : undefined;
  const campo = await campoEmUso({ email: b.email, whatsapp: b.whatsapp, instagram: b.instagram }, exceto);
  return json({ disponivel: !campo, campo, erro: campo ? MSG_DUPLICADO[campo] : undefined });
}
