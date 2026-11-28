// Ilustrações 3D (SVG com sombras, brilho e volume) dos formatos de unha. Desenhadas para este projeto.
const PATHS: Record<string, string> = {
  quadrada: "M30 54 C30 45 40 40 60 40 C80 40 90 45 90 54 L90 150 L30 150 Z",
  quadradaoval: "M30 54 C30 45 40 40 60 40 C80 40 90 45 90 54 L90 138 Q90 152 76 152 L44 152 Q30 152 30 138 Z",
  bailarina: "M30 54 C30 45 40 40 60 40 C80 40 90 45 90 54 L82 164 Q81 172 73 172 L47 172 Q39 172 38 164 Z",
  oval: "M30 54 C30 45 40 40 60 40 C80 40 90 45 90 54 L90 118 C90 152 76 170 60 170 C44 170 30 152 30 118 Z",
  almond: "M30 54 C30 45 40 40 60 40 C80 40 90 45 90 54 L89 108 C88 138 80 158 70 168 C66 172 63 174 60 174 C57 174 54 172 50 168 C40 158 32 138 31 108 Z",
  stiletto: "M30 54 C30 45 40 40 60 40 C80 40 90 45 90 54 L87 122 C82 160 68 196 60 206 C52 196 38 160 33 122 Z",
};

export default function NailShape({ shape, className = "" }: { shape: string; className?: string }) {
  const d = PATHS[shape] ?? PATHS.oval;
  const id = `n-${shape}`;
  return (
    <svg viewBox="0 0 120 216" className={className} role="img" aria-label={`Unha ${shape}`}>
      <defs>
        <linearGradient id={`${id}-skin`} x1="0" x2="1"><stop offset="0" stopColor="#d9a583" /><stop offset=".45" stopColor="#f3d2b8" /><stop offset="1" stopColor="#d19d7b" /></linearGradient>
        <linearGradient id={`${id}-nail`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3c9bd" /><stop offset=".55" stopColor="#dda094" /><stop offset="1" stopColor="#b97a70" /></linearGradient>
        <radialGradient id={`${id}-hi`} cx=".32" cy=".22" r=".6"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-edge`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#7a4a40" stopOpacity=".35" /></linearGradient>
        <filter id={`${id}-blur`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5" /></filter>
        <filter id={`${id}-blur2`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4" /></filter>
        <clipPath id={`${id}-clip`}><path d={d} /></clipPath>
      </defs>
      {/* dedo */}
      <path d="M24 0 H96 V116 Q96 140 60 140 Q24 140 24 116 Z" fill={`url(#${id}-skin)`} />
      <path d="M32 6 H44 V120 Q38 128 32 122 Z" fill="#fff" opacity=".18" filter={`url(#${id}-blur2)`} />
      {/* sombra projetada pela unha */}
      <path d={d} transform="translate(3 6)" fill="#5b3a2c" opacity=".35" filter={`url(#${id}-blur)`} />
      {/* corpo da unha */}
      <path d={d} fill={`url(#${id}-nail)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <rect x="30" y="40" width="60" height="180" fill={`url(#${id}-edge)`} />
        <ellipse cx="47" cy="78" rx="11" ry="30" fill={`url(#${id}-hi)`} transform="rotate(-6 47 78)" />
        <path d="M70 46 C76 80 76 120 72 150" stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" filter={`url(#${id}-blur2)`} />
        <path d="M30 40 C45 52 75 52 90 40 L90 36 L30 36 Z" fill="#f6e6dc" opacity=".55" />
      </g>
      <path d={d} fill="none" stroke="#a66b60" strokeOpacity=".55" strokeWidth="1.2" />
    </svg>
  );
}
