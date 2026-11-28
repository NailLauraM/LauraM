import { clientIp, err, json, makeCookie, onlyDigits, sameOrigin, tooManyAttempts, recordFailure } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { campoDuplicado, emailEmUso, MSG_EMAIL_DUPLICADO, senhaDoCliente, validarCliente } from "@/lib/server/clientes";

export async function POST(req: Request) {
  if (!configured()) return err("Serviço indisponível.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return err("Dados inválidos."); }
  const ip = `signup:${clientIp(req)}`;
  if (await tooManyAttempts([ip])) return err("Muitas tentativas. Tente novamente em alguns minutos.", 429);
  const v = validarCliente(body);
  if (!v.ok) return err(v.erro);
  if (await emailEmUso(v.data.email)) return err(MSG_EMAIL_DUPLICADO, 409);
  const phone = onlyDigits(String(v.data.whatsapp));
  const id = crypto.randomUUID();
  const data = { ...v.data, id, criadoEm: new Date().toISOString(), criadoPor: "cliente" };
  const { error } = await db().from("records").insert({ collection: "clientes", id, data, secret: await senhaDoCliente(String(v.data.nascimento)) });
  await recordFailure([ip]); // conta cada cadastro por IP (limite simples contra abuso)
  if (error) return campoDuplicado(error) === "email" ? err(MSG_EMAIL_DUPLICADO, 409) : campoDuplicado(error) ? err("Este WhatsApp já está cadastrado. Entre com seu celular e data de nascimento.", 409) : err("Não foi possível salvar o cadastro.", 500);
  const name = String(v.data.nome).split(" ")[0];
  return json({ ok: true, session: { role: "client", name, phone, cadastro: true } }, { cookie: makeCookie({ role: "client", name, phone }) });
}
