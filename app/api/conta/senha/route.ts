import { clearFailures, err, hashSecret, json, normalizeBirth, recordFailure, tooManyAttempts, verifySecret } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { contaLogada } from "@/lib/server/conta";
import { senhaValida } from "@/lib/server/reset";

// Troca de senha da própria cliente: exige a senha atual (ou a data de nascimento, se ainda não trocou).
export async function POST(req: Request) {
  const c = await contaLogada(req, true);
  if ("resp" in c) return c.resp;
  let b: { atual?: string; nova?: string };
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const chave = `senha:${c.row.id}`;
  if (await tooManyAttempts([chave])) return err("Muitas tentativas. Aguarde 15 minutos.", 429);
  const atual = String(b.atual ?? "").normalize("NFKC").trim();
  const nova = String(b.nova ?? "").normalize("NFKC").trim();
  const semSenha = !c.row.secret; // cadastro feito só com nome e celular: ainda não tem senha, então não há "senha atual"
  const ok = semSenha || atual.length > 0 && atual.length <= 80 && ((await verifySecret(atual, c.row.secret)) || (normalizeBirth(atual) !== atual && (await verifySecret(normalizeBirth(atual), c.row.secret))));
  if (!ok) { await recordFailure([chave]); return err("A senha atual não confere.", 400); }
  const ruim = senhaValida(nova);
  if (ruim) return err(ruim);
  if (!semSenha && nova === atual) return err("A nova senha precisa ser diferente da atual.");
  const { error } = await db().from("records").update({ secret: await hashSecret(nova) }).eq("collection", "clientes").eq("id", c.row.id);
  if (error) return err("Não foi possível salvar a senha.", 500);
  await clearFailures([chave]);
  return json({ ok: true });
}
