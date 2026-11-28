import { clearCookie, json, sameOrigin, err } from "@/lib/server/auth";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err("Origem não permitida.", 403);
  return json({ ok: true }, { cookie: clearCookie() });
}
