// Cartela de esmaltes do Studio: 40 cores numeradas (001–040). Os tons foram extraídos da foto da cartela.
export type CorCartela = { cod: string; hex: string; glitter?: boolean };

const HEX = "fec5c9 ffd6bd da9cec f5cb71 dd4d75 c9a67e e38ba1 a53b60 983041 b86d69 f16783 61b1a2 956c63 523a51 33615f 6c508d 325da0 1f2541 4f474e 226083 61bfb5 73bad4 6581c5 fb78a9 fe98a4 f08390 fe6a54 dcbe24 83c29e ff636d 2faf3f c3c615 8a8874 5d5a50 b99634 8e908e 1b252f d1cfbe 1b2028 a43241".split(" ");
const GLITTER = new Set(["004", "006", "035", "036"]);

export const CARTELA: CorCartela[] = HEX.map((h, i) => {
  const cod = String(i + 1).padStart(3, "0");
  return { cod, hex: `#${h}`, glitter: GLITTER.has(cod) || undefined };
});

/** Quantas cores a cliente pode marcar como preferidas. */
export const MAX_CORES = 5;

const POR_COD = new Map(CARTELA.map((c) => [c.cod, c]));
export const corPorCod = (cod: string) => POR_COD.get(cod);

/** Lê o campo salvo (lista de códigos) e descarta o que não existe na cartela. */
export function lerCores(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) if (typeof x === "string" && POR_COD.has(x) && !out.includes(x)) out.push(x);
  return out.slice(0, MAX_CORES);
}
