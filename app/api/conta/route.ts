import { err, json } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { campoDuplicado, campoEmUso, MSG_DUPLICADO } from "@/lib/server/clientes";
import { lerCores } from "@/lib/cartela";
import { contaLogada, cookieDe } from "@/lib/server/conta";

// Campos que a própria cliente pode editar. WhatsApp (é o login), nascimento, foto, perfil e id ficam de fora.
const TEXTOS = ["instagram", "cores", "profissao", "origem", "endereco", "bairro", "cidade", "estado", "medicamentoQual", "alergias", "outras"] as const;
const ANAMNESE = new Set(["unhaEncravada", "roerUnhas", "retiraCuticula", "micoseAtual", "jaTeveMicose", "sudorese", "descamacoes", "estrias", "manchas", "descolamento", "gestante", "diabetes", "esportes", "medicamento", "fumante", "veracidade", "cuidados", "fotos"]);

export async function GET(req: Request) {
  const c = await contaLogada(req, false);
  if ("resp" in c) return c.resp;
  return json({ cadastro: { ...c.row.data, perfil: c.row.perfil } }); // nunca devolve o hash da senha
}

export async function PUT(req: Request) {
  const c = await contaLogada(req, true);
  if ("resp" in c) return c.resp;
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return err("Dados inválidos."); }
  const nome = String(b.nome ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 160);
  if (nome.length < 3) return err("Informe o nome completo.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return err("Informe um e-mail válido.");
  const novo: Record<string, unknown> = { ...c.row.data, nome, email };
  for (const k of TEXTOS) if (typeof b[k] === "string") novo[k] = (b[k] as string).trim().slice(0, 500);
  if (b.semInstagram) novo.instagram = "";
  const dup0 = await campoEmUso({ email, instagram: novo.instagram }, c.row.id);
  if (dup0) return err(MSG_DUPLICADO[dup0], 409);
  if ("coresCartela" in b) novo.coresCartela = lerCores(b.coresCartela);
  novo.semInstagram = !!b.semInstagram;
  if (novo.semInstagram) novo.instagram = "";
  if (b.anamnese && typeof b.anamnese === "object") {
    const an: Record<string, string> = {};
    for (const [k, v] of Object.entries(b.anamnese as Record<string, unknown>)) if (ANAMNESE.has(k) && (v === "sim" || v === "nao")) an[k] = v;
    novo.anamnese = an;
  }
  const { error } = await db().from("records").update({ data: novo }).eq("collection", "clientes").eq("id", c.row.id);
  if (error) return campoDuplicado(error) ? err(MSG_DUPLICADO[campoDuplicado(error)!], 409) : err("Não foi possível salvar.", 500);
  return json({ ok: true, cadastro: { ...novo, perfil: c.row.perfil } }, { cookie: cookieDe(c.s, nome) });
}
