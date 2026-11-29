import { timingSafeEqual } from "node:crypto";
import { configured } from "@/lib/server/db";
import { rodarLembretes } from "@/lib/server/lembretes";

export const maxDuration = 60;

// Chamado pelo Vercel Cron (vercel.json). A Vercel envia "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!configured() || !secret) return new Response("off", { status: 503 });
  const a = Buffer.from(req.headers.get("authorization") ?? ""), b = Buffer.from(`Bearer ${secret}`);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response("não autorizado", { status: 401 });
  try { return Response.json(await rodarLembretes(), { headers: { "Cache-Control": "no-store" } }); }
  catch (e) { console.error("lembretes", e); return new Response("erro", { status: 500 }); }
}
