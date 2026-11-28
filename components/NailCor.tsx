import { useId } from "react";

// Mistura a cor com branco (t>0) ou preto (t<0) para criar luz e sombra do esmalte.
function tom(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t)));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}

// Pontinhos de glitter em posições fixas (sem aleatório, para não variar entre servidor e navegador).
const BRILHOS: [number, number, number][] = [[22, 40, 1.3], [38, 34, 1], [30, 56, 1.6], [44, 62, 1.2], [20, 78, 1], [36, 80, 1.5], [46, 96, 1], [26, 100, 1.3], [40, 112, 1.1], [30, 124, 1.4], [20, 116, 1], [44, 132, 1], [34, 142, 1.2], [24, 52, 0.9], [42, 76, 0.9], [28, 90, 0.9]];

/** Unha 3D (esmalte com brilho e volume) na cor da cartela. */
export default function NailCor({ hex, glitter, className = "" }: { hex: string; glitter?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const d = "M8 34 C8 18 18 10 33 10 C48 10 58 18 58 34 L58 108 C58 140 48 160 33 160 C18 160 8 140 8 108 Z";
  return (
    <svg viewBox="0 0 66 172" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tom(hex, 0.18)} /><stop offset=".5" stopColor={hex} /><stop offset="1" stopColor={tom(hex, -0.28)} />
        </linearGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity=".22" /><stop offset=".22" stopColor="#000" stopOpacity="0" /><stop offset=".78" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".3" />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".28" />
        </linearGradient>
        <radialGradient id={`${id}h`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".4" stopColor="#fff" stopOpacity=".5" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset=".8" stopColor="#fff" stopOpacity=".3" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}f`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3" /></filter>
        <filter id={`${id}g`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.1" /></filter>
        <clipPath id={`${id}c`}><path d={d} /></clipPath>
      </defs>
      <path d={d} transform="translate(2 6)" fill="#2a160a" opacity=".35" filter={`url(#${id}f)`} />
      <path d={d} fill={`url(#${id}b)`} />
      <g clipPath={`url(#${id}c)`}>
        <rect x="0" y="0" width="66" height="172" fill={`url(#${id}e)`} />
        <rect x="0" y="0" width="66" height="172" fill={`url(#${id}p)`} />
        {glitter && (
          <g>
            <rect x="0" y="0" width="66" height="172" fill={`url(#${id}s)`} opacity=".55" />
            {BRILHOS.map(([x, y, r], i) => <circle key={i} cx={x + (i % 3) * 6} cy={y} r={r} fill="#fff" opacity={i % 2 ? 0.95 : 0.6} />)}
          </g>
        )}
        <ellipse cx="22" cy="58" rx="8" ry="30" fill={`url(#${id}h)`} transform="rotate(-5 22 58)" />
        <path d="M47 24 C52 60 52 100 48 138" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" fill="none" filter={`url(#${id}g)`} />
        <path d="M8 30 C22 22 44 22 58 30 L58 26 L8 26 Z" fill="#fff" opacity=".25" />
      </g>
      <path d={d} fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="1" />
    </svg>
  );
}
