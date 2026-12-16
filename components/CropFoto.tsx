"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Btn } from "./admin/ui";
import { useScrollLock } from "@/lib/useScrollLock";

const VIEW_MAX = 288; // lado máximo da área de enquadramento (px)
const OUT = 400;  // lado maior da imagem final (px)

/** Recorte de foto: arraste para posicionar, use o zoom para ajustar. Devolve um JPEG (data URL) na proporção pedida (padrão: quadrado com máscara circular). */
export default function CropFoto({ arquivo, onCancel, onDone, aspecto = 1, circulo = true, saida = OUT }: { arquivo: File; onCancel: () => void; onDone: (dataUrl: string) => void; aspecto?: number; circulo?: boolean; saida?: number }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [erro, setErro] = useState("");
  const [zoom, setZoom] = useState(1);
  const [VW, setView] = useState(VIEW_MAX); // largura real da área (encolhe em telas estreitas)
  const caixa = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // deslocamento do centro da imagem, em px da área
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(arquivo);
    const i = new Image();
    i.onload = () => setImg(i);
    i.onerror = () => setErro("Não foi possível abrir esta imagem.");
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  useEffect(() => {
    const el = caixa.current; if (!el) return;
    const medir = () => { const w = Math.floor(el.clientWidth); if (w > 0) setView(Math.min(VIEW_MAX, w)); };
    medir();
    const ro = new ResizeObserver(medir); ro.observe(el);
    return () => ro.disconnect();
  }, [erro]);

  const VH = VW / aspecto; // altura da área
  const OW = aspecto >= 1 ? saida : Math.round(saida * aspecto), OH = aspecto >= 1 ? Math.round(saida / aspecto) : saida;
  const base = img ? Math.max(VW / img.width, VH / img.height) : 1; // escala que cobre a área
  const esc = base * zoom;
  const limitar = (p: { x: number; y: number }, z = zoom) => {
    if (!img) return p;
    const mx = Math.max(0, (img.width * base * z - VW) / 2), my = Math.max(0, (img.height * base * z - VH) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  };
  const posL = limitar(pos);
  const mudarZoom = (z: number) => { setZoom(z); setPos((p) => limitar(p, z)); };

  function gerar() {
    if (!img) return;
    const c = document.createElement("canvas"); c.width = OW; c.height = OH;
    const ctx = c.getContext("2d")!;
    const k = OW / VW;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, OW, OH);
    const w = img.width * esc * k, h = img.height * esc * k;
    ctx.drawImage(img, OW / 2 + posL.x * k - w / 2, OH / 2 + posL.y * k - h / 2, w, h);
    onDone(c.toDataURL("image/jpeg", 0.85));
  }

  useScrollLock(true);

  // Portal no body: evita que o conteúdo da página (ou ancestrais com transform/blur) fique por cima do modal.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Recortar foto" className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-4">
      <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-sm flex-col overflow-hidden rounded-3xl bg-[#faf8f4] shadow-2xl">
        <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-3">
        <h2 className="text-lg font-extrabold text-cocoa">Ajustar foto</h2>
        <p className="mt-0.5 text-sm text-cocoa/75">Arraste a foto e use o zoom para escolher o enquadramento.</p>
        {erro ? <p role="alert" className="mt-4 text-sm font-semibold text-rose-700">{erro}</p> : (
          <div ref={caixa} className="mx-auto mt-4 touch-none select-none overflow-hidden rounded-2xl bg-cocoa/10" style={{ width: "100%", maxWidth: VIEW_MAX, height: VH }}>
            <div className="relative cursor-grab active:cursor-grabbing" style={{ width: VW, height: VH }}
              onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: posL.x, py: posL.y }; }}
              onPointerMove={(e) => { const d = drag.current; if (d) setPos(limitar({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y })); }}
              onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
              {img && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img.src} alt="" draggable={false} className="pointer-events-none absolute"
                  style={{ maxWidth: "none", maxHeight: "none", width: img.width * esc, height: img.height * esc, left: VW / 2 + posL.x - (img.width * esc) / 2, top: VH / 2 + posL.y - (img.height * esc) / 2 }} />
              )}
              {/* escurece fora do círculo, que é como a foto aparece no perfil */}
              <div className={`pointer-events-none absolute inset-0 ${circulo ? "rounded-full" : ""}`} style={{ boxShadow: "0 0 0 999px rgba(0,0,0,.5)", border: "2px solid rgba(255,255,255,.9)" }} />
            </div>
          </div>
        )}
        <label className="mt-4 flex items-center gap-3 text-sm font-semibold text-cocoa">
          <span className="shrink-0">Zoom</span>
          <input type="range" min={1} max={3} step={0.01} value={zoom} disabled={!img} onChange={(e) => mudarZoom(parseFloat(e.target.value))} aria-label="Zoom" className="w-full accent-[#4a321e]" />
        </label>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-cocoa/10 bg-[#faf8f4] px-5 py-4">
          <Btn kind="soft" onClick={onCancel}>Cancelar</Btn>
          <Btn onClick={gerar} disabled={!img}>Usar esta foto</Btn>
        </div>
      </div>
    </div>,
    document.body,
  );
}
