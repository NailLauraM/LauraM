import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { clientIp, hashSecret, makeCookie, normalizeBirth, readSession, verifySecret } from "@/lib/server/auth";
import { validarCliente } from "@/lib/server/clientes";
import { assinaturaValida } from "@/lib/server/pix";

const req = (headers: Record<string, string>) => new Request("https://x.test/", { headers });

describe("senha (scrypt)", () => {
  it("confere a senha certa e recusa a errada ou um hash inválido", async () => {
    const h = await hashSecret("abc123");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifySecret("abc123", h)).toBe(true);
    expect(await verifySecret("abc124", h)).toBe(false);
    expect(await verifySecret("abc123", null)).toBe(false);
    expect(await verifySecret("abc123", "texto-solto")).toBe(false);
  });
  it("normaliza a data de nascimento para ddmmaaaa", () => {
    expect(normalizeBirth("1990-05-21")).toBe("21051990");
    expect(normalizeBirth("21/05/1990")).toBe("21051990");
  });
});

describe("cookie de sessão", () => {
  const cookieDe = (c: string) => c.split(";")[0];
  it("lê uma sessão válida", () => {
    const s = readSession(req({ cookie: cookieDe(makeCookie({ role: "client", name: "Ana", phone: "85999999999" })) }));
    expect(s).toMatchObject({ role: "client", name: "Ana", phone: "85999999999" });
  });
  it("recusa cookie adulterado, sem assinatura ou vencido", () => {
    const c = cookieDe(makeCookie({ role: "client", name: "Ana", phone: "85999999999" }));
    const [p, sig] = c.replace("laura_session=", "").split(".");
    const falso = Buffer.from(JSON.stringify({ role: "admin", name: "Ana", exp: Date.now() + 1e9 })).toString("base64url");
    expect(readSession(req({ cookie: `laura_session=${falso}.${sig}` }))).toBeNull();
    expect(readSession(req({ cookie: `laura_session=${p}` }))).toBeNull();
    expect(readSession(req({ cookie: cookieDe(makeCookie({ role: "client", name: "Ana" }, -1)) }))).toBeNull();
  });
});

describe("clientIp", () => {
  it("não confia no primeiro valor de X-Forwarded-For", () => {
    expect(clientIp(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(req({ "x-real-ip": "198.51.100.7", "x-forwarded-for": "6.6.6.6" }))).toBe("198.51.100.7");
    expect(clientIp(req({}))).toBe("ip?");
  });
});

describe("validarCliente", () => {
  it("aceita só nome e celular", () => {
    const r = validarCliente({ nome: "Ana Souza", whatsapp: "(85) 99999-9999" });
    expect(r.ok).toBe(true);
  });
  it("recusa nome curto, celular inválido, e-mail e nascimento inválidos", () => {
    expect(validarCliente({ nome: "A", whatsapp: "85999999999" }).ok).toBe(false);
    expect(validarCliente({ nome: "Ana", whatsapp: "123" }).ok).toBe(false);
    expect(validarCliente({ nome: "Ana", whatsapp: "85999999999", email: "sem-arroba" }).ok).toBe(false);
    expect(validarCliente({ nome: "Ana", whatsapp: "85999999999", nascimento: "2999-01-01" }).ok).toBe(false);
  });
  it("nunca aceita campos de controle vindos do navegador", () => {
    const r = validarCliente({ nome: "Ana", whatsapp: "85999999999", perfil: "admin", secret: "x", senhaHash: "y", role: "admin", foto: "http://x" });
    expect(r.ok).toBe(true);
    if (r.ok) for (const k of ["perfil", "secret", "senhaHash", "role", "foto"]) expect(r.data).not.toHaveProperty(k);
  });
});

describe("assinatura do webhook do Mercado Pago", () => {
  const assina = (id: string, rid: string, ts: string, secret = "segredo-de-teste") =>
    `ts=${ts},v1=${createHmac("sha256", secret).update(`id:${id};request-id:${rid};ts:${ts};`).digest("hex")}`;
  it("aceita a assinatura certa e recusa as erradas", () => {
    const ok = req({ "x-signature": assina("123", "r1", "1700000000"), "x-request-id": "r1" });
    expect(assinaturaValida(ok, "123")).toBe(true);
    expect(assinaturaValida(ok, "124")).toBe(false);
    expect(assinaturaValida(req({ "x-signature": assina("123", "r1", "1700000000", "outro"), "x-request-id": "r1" }), "123")).toBe(false);
    expect(assinaturaValida(req({}), "123")).toBe(false);
  });
});
