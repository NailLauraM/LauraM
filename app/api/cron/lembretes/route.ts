import { timingSafeEqual } from "node:crypto";
import { configured, db } from "@/lib/server/db";
import { rodarLembretes } from "@/lib/server/lembretes";
import { limparAntigos } from "@/lib/server/manutencao";

export const maxDuration = 60;

// Chamado pelo Vercel Cron (vercel.json). A Vercel envia "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!configured() || !secret) return new Response("off", { status: 503 });
  // Tolera espaços extras (colados no cron-job.org ou na Vercel) e "bearer" em minúsculas.
  const recebido = /^bearer\s+(.*?)\s*$/i.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
  const a = Buffer.from(recebido), b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response("não autorizado", { status: 401 });
  // batimento: o painel avisa se o agendador externo parar de chamar esta rota
  await db().from("records").upsert({ collection: "doc", id: "cron-lembretes", data: { id: "cron-lembretes", ultima: Date.now() } }, { onConflict: "collection,id" });
  await limparAntigos().catch((e) => console.error("limpeza", e));
  try { return Response.json(await rodarLembretes(), { headers: { "Cache-Control": "no-store" } }); }
  catch (e) { console.error("lembretes", e); return new Response("erro", { status: 500 }); }
}
