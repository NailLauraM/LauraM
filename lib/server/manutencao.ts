import "server-only";
import { db } from "./db";
import { expirarReservas } from "./records";

const antes = (dias: number) => new Date(Date.now() - dias * 864e5).toISOString();

/** Limpeza periódica (chamada pelo cron): tentativas de login, eventos de webhook e tokens de senha vencidos. */
export async function limparAntigos() {
  await expirarReservas();
  await Promise.all([
    db().from("login_attempts").delete().lt("quando", antes(1)),
    db().from("webhook_events").delete().lt("recebido_em", antes(30)),
    db().from("password_resets").delete().lt("expires_at", antes(7)),
  ]);
}
