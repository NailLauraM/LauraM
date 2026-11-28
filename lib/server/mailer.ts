import "server-only";
import nodemailer from "nodemailer";

// Envio de e-mail. Duas opções (use uma): Resend (RESEND_API_KEY) ou SMTP (ex.: Gmail com senha de app).
// Segredos ficam só em variáveis de ambiente do servidor.
export const mailConfigured = () => !!process.env.RESEND_API_KEY || !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

// Limpa valores colados na Vercel: espaços/aspas nas pontas e, na senha de app do Google, os espaços entre os grupos.
const env = (k: string) => (process.env[k] ?? "").trim().replace(/^["']|["']$/g, "").trim();

export async function sendMail(to: string, subject: string, text: string, html: string): Promise<void> {
  const from = env("MAIL_FROM") || env("SMTP_USER");
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}`);
    return;
  }
  const port = Number(env("SMTP_PORT") || 465);
  const t = nodemailer.createTransport({ host: env("SMTP_HOST"), port, secure: port === 465, auth: { user: env("SMTP_USER"), pass: env("SMTP_PASS").replace(/\s+/g, "") } });
  try { await t.sendMail({ from, to, subject, text, html }); }
  catch (e) {
    // diagnóstico seguro: nunca registra a senha, só o usuário usado e o tamanho dela (senha de app do Google = 16)
    const x = e as { code?: string; responseCode?: number };
    throw new Error(`${e instanceof Error ? e.message : "erro"} | host=${env("SMTP_HOST")} port=${port} user=${env("SMTP_USER")} passLen=${env("SMTP_PASS").replace(/\s+/g, "").length} code=${x.code ?? ""} ${x.responseCode ?? ""}`);
  }
}
