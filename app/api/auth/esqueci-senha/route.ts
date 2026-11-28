import { after } from "next/server";
import { clientIp, json, err, onlyDigits, recordFailure, sameOrigin, tooManyAttempts } from "@/lib/server/auth";
import { configured, db } from "@/lib/server/db";
import { mailConfigured, sendMail } from "@/lib/server/mailer";
import { criarToken, normEmail, RESET_TTL_MIN, siteUrl, validEmail } from "@/lib/server/reset";

const OK = { ok: true, mensagem: "Se este e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Ele vale por 1 hora." };

// Pedido de recuperação. A resposta é sempre a mesma, exista o e-mail ou não (não revela cadastros).
export async function POST(req: Request) {
  if (!configured() || !mailConfigured() || !siteUrl()) return err("Recuperação de senha indisponível no momento.", 503);
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  let b: { email?: string };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const email = normEmail(b.email);
  if (!validEmail(email)) return err("Informe um e-mail válido.");

  const keys = [`reset-ip:${clientIp(req)}`, `reset-mail:${email}`];
  if (await tooManyAttempts(keys)) return json(OK); // sem aviso: não deixa descobrir nada nem inundar a caixa de entrada
  await recordFailure(keys);

  // Procura as contas e envia depois da resposta (o tempo de resposta não revela se o e-mail existe).
  after(async () => {
    try {
      const contas: { kind: "client" | "admin"; ref: string; rotulo: string }[] = [];
      const { data: rows } = await db().from("records").select("id, data").eq("collection", "clientes");
      for (const r of (rows ?? []) as { id: string; data: Record<string, string> }[]) {
        if (normEmail(r.data.email) === email) contas.push({ kind: "client", ref: r.id, rotulo: `Conta do celular final ${onlyDigits(r.data.whatsapp).slice(-4)}` });
      }
      if (process.env.ADMIN_RECOVERY_EMAIL && normEmail(process.env.ADMIN_RECOVERY_EMAIL) === email) contas.push({ kind: "admin", ref: "admin", rotulo: "Painel da administradora (usuário Laura)" });
      if (!contas.length) return;
      const links: string[] = [];
      for (const c of contas) links.push(`${contas.length > 1 ? c.rotulo + ": " : ""}${siteUrl()}/redefinir-senha?token=${await criarToken(c.kind, c.ref)}`);
      const text = `Olá!\n\nRecebemos um pedido para criar uma nova senha no site da Laura M. Nail Designer.\n\n${links.join("\n\n")}\n\nO link vale por ${RESET_TTL_MIN} minutos e só pode ser usado uma vez. Se você não pediu, ignore este e-mail: sua senha continua a mesma.`;
      const html = `<div style="font-family:Arial,sans-serif;max-width:480px;color:#3b2a22"><h2>Nova senha</h2><p>Recebemos um pedido para criar uma nova senha no site da <b>Laura M. Nail Designer</b>.</p>${links.map((l) => { const i = l.indexOf("http"); return `<p>${i > 0 ? l.slice(0, i) : ""}<a href="${l.slice(i)}" style="display:inline-block;background:#3b2a22;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Criar nova senha</a></p>`; }).join("")}<p style="font-size:13px">O link vale por ${RESET_TTL_MIN} minutos e só pode ser usado uma vez. Se você não pediu, ignore este e-mail: sua senha continua a mesma.</p></div>`;
      await sendMail(email, "Recuperação de senha - Laura M. Nail Designer", text, html);
    } catch (e) { console.error("esqueci-senha: falha ao enviar", e instanceof Error ? e.message : "erro"); }
  });
  return json(OK);
}
