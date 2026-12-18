import "server-only";
import { clientePorFone, err, makeCookie, onlyDigits, sameOrigin, sessaoAtual, type ClienteRow, type Sess } from "./auth";
import { configured } from "./db";

/** Resolve a conta logada (cliente ou administradora-cliente). Retorna a resposta de erro pronta, ou a conta. */
export async function contaLogada(req: Request, escrita: boolean): Promise<{ resp: Response } | { s: Sess; row: ClienteRow }> {
  if (!configured()) return { resp: err("Serviço indisponível.", 503) };
  if (escrita && !sameOrigin(req)) return { resp: err("Origem não permitida.", 403) };
  const s = await sessaoAtual(req);
  if (!s?.phone) return { resp: err("Entre na sua conta para continuar.", 401) };
  const row = await clientePorFone(onlyDigits(s.phone));
  if (!row) return { resp: err("Cadastro não encontrado.", 404) };
  return { s, row };
}

export const cookieDe = (s: Sess, nome: string) => makeCookie({ role: s.role, name: nome.split(" ")[0], phone: s.phone, v: s.v }, s.role === "admin" ? 7 : 30);
