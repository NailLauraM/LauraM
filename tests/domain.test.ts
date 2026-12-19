import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { horariosDoDia, precoFinal, slotsDoDia, totalSelos, type Agendamento, type Bloqueio } from "@/lib/domain";

const ag = (o: Partial<Agendamento>): Agendamento => ({
  id: "a", clienteNome: "X", clienteWhats: "85999999999", servicoId: "s", servicoNome: "S", adicionais: [], data: "2026-12-21",
  hora: "09:00", duracao: 60, valor: 80, pago: "total", status: "agendado", fidelidade: true, criadoEm: "", ...o,
});

describe("precoFinal", () => {
  it("usa o promocional só quando é maior que 0 e menor que o preço", () => {
    expect(precoFinal({ preco: 100, promo: 80 })).toBe(80);
    expect(precoFinal({ preco: 100, promo: 100 })).toBe(100);
    expect(precoFinal({ preco: 100, promo: 0 })).toBe(100);
    expect(precoFinal({ preco: 100 })).toBe(100);
  });
});

describe("slotsDoDia", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-18T12:00:00-03:00")); });
  afterEach(() => vi.useRealTimers());

  it("não oferece horário que atravessa o almoço (12h-13h) nem passa das 18h", () => {
    const s = slotsDoDia("2026-12-21", 120, [], []);
    expect(s).toContain("08:00");
    expect(s).not.toContain("11:00"); // 11h-13h bate no almoço
    expect(s).toContain("13:00");
    expect(s).not.toContain("16:30"); // terminaria às 18h30
    expect(s).toContain("16:00");
  });
  it("tira horários ocupados e respeita a duração", () => {
    const s = slotsDoDia("2026-12-21", 60, [ag({ hora: "09:00", duracao: 90 })], []);
    expect(s).not.toContain("08:30"); // 8h30-9h30 bate com 9h-10h30
    expect(s).not.toContain("09:00");
    expect(s).not.toContain("10:00");
    expect(s).toContain("10:30");
    expect(s).toContain("08:00");
  });
  it("cancelada e Pix vencido não seguram o horário", () => {
    const venc = ag({ id: "b", pago: "nao", expira: "2026-12-18T10:00:00-03:00" });
    const canc = ag({ id: "c", status: "cancelado" });
    expect(slotsDoDia("2026-12-21", 60, [venc, canc], [])).toContain("09:00");
  });
  it("Pix ainda dentro do prazo segura o horário", () => {
    const ok = ag({ pago: "nao", expira: "2026-12-18T13:00:00-03:00" });
    expect(slotsDoDia("2026-12-21", 60, [ok], [])).not.toContain("09:00");
  });
  it("dia bloqueado não tem horários", () => {
    const b: Bloqueio = { id: "x", inicio: "2026-12-20", fim: "2026-12-22", motivo: "" };
    expect(slotsDoDia("2026-12-21", 60, [], [b])).toEqual([]);
  });
  it("hoje não oferece horário que já passou", () => {
    vi.setSystemTime(new Date("2026-12-18T10:15:00-03:00"));
    const s = slotsDoDia("2026-12-18", 30, [], []);
    expect(s).not.toContain("10:00");
    expect(s).not.toContain("10:15");
    expect(s).toContain("10:30");
  });
});

describe("totalSelos", () => {
  it("conta pagos de serviço participante, soma o ajuste e limita à meta", () => {
    const l = [ag({}), ag({ id: "2" }), ag({ id: "3", pago: "sinal" }), ag({ id: "4", status: "cancelado" }), ag({ id: "5", fidelidade: false })];
    expect(totalSelos(l, 0, 10)).toBe(2);
    expect(totalSelos(l, 3, 10)).toBe(5);
    expect(totalSelos(l, 50, 10)).toBe(10);
    expect(totalSelos(l, -9, 10)).toBe(0);
    expect(totalSelos(l, "abc", 10)).toBe(2);
  });
});

describe("horário de funcionamento", () => {
  const dias = Array.from({ length: 7 }, () => ({ aberto: true, abre: "08:00", fecha: "18:00" }));
  it("dia fechado não tem horários", () => {
    const h = dias.map((d, i) => (i === 0 ? { ...d, aberto: false } : d));
    expect(slotsDoDia("2026-12-20", 60, [], [], undefined, { horarios: h })).toEqual([]); // domingo
    expect(slotsDoDia("2026-12-21", 60, [], [], undefined, { horarios: h }).length).toBeGreaterThan(0);
  });
  it("respeita abre e fecha do dia", () => {
    const h = dias.map((d, i) => (i === 1 ? { aberto: true, abre: "10:00", fecha: "15:00" } : d));
    const s = slotsDoDia("2026-12-21", 60, [], [], undefined, { horarios: h, almocoInicio: "", almocoFim: "" });
    expect(s[0]).toBe("10:00");
    expect(s[s.length - 1]).toBe("14:00");
    expect(horariosDoDia({ horarios: h }, "2026-12-21")[0]).toBe("10:00");
  });
  it("pausa configurável", () => {
    const s = slotsDoDia("2026-12-21", 60, [], [], undefined, { almocoInicio: "14:00", almocoFim: "15:00" });
    expect(s).not.toContain("14:00");
    expect(s).toContain("12:00");
  });
});
