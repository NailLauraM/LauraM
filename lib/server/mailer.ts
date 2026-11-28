import "server-only";
import nodemailer from "nodemailer";

// Envio de e-mail. Duas opções (use uma): Resend (RESEND_API_KEY) ou SMTP (ex.: Gmail com senha de app).
// Segredos ficam só em variáveis de ambiente do servidor.
export const mailConfigured = () => !!process.env.RESEND_API_KEY || !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export async function sendMail(to: string, subject: string, text: string, html: string): Promise<void> {
  const from = process.env.MAIL_FROM || process.env.SMTP_USER || "";
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}`);
    return;
  }
  const port = Number(process.env.SMTP_PORT ?? 465);
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  await t.sendMail({ from, to, subject, text, html });
}
