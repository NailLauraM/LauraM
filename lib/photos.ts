"use client";
import { useStore } from "./data";
import { content } from "./content";

export type PhotoKey = keyof typeof content.photos;
type Over = Partial<Record<PhotoKey, string>>;

/** Fotos da tela inicial: trocas feitas no painel ficam salvas no banco para todos os visitantes. */
export function usePhotos() {
  const [over, setOver] = useStore<Over>("laura:photos", {});
  const photos = { ...content.photos, ...over } as Record<PhotoKey, string>;
  const setPhoto = (k: PhotoKey, url: string) => { setOver({ ...over, [k]: url }); return true; };
  const resetPhoto = (k: PhotoKey) => { const r = { ...over }; delete r[k]; setOver(r); return true; };
  return { photos, overridden: over, setPhoto, resetPhoto };
}

/** Reduz a imagem no navegador e envia ao servidor, que guarda no Storage e devolve a URL pública. */
export async function uploadImage(file: File, max = 1000): Promise<string> {
  return sendDataUrl(await fileToDataUrl(file, max));
}

/** Envia uma imagem (data URL) ao servidor e devolve a URL pública. */
export async function sendDataUrl(dataUrl: string): Promise<string> {
  const r = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ dataUrl }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro ?? "Falha no envio da imagem");
  return j.url as string;
}

export function fileToDataUrl(file: File, max = 1000): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => rej(new Error("Imagem inválida"));
    img.src = url;
  });
}
