/**
 * Ícone de sucesso: círculo verde que se desenha, check que é traçado
 * e, depois, pulsação suave contínua. Estilos em app/theme.css (.success-check).
 */
export default function SuccessCheck({ className = "h-20 w-20" }: { className?: string }) {
  return (
    <span className={`success-check mx-auto block ${className}`} role="img" aria-label="Pagamento confirmado">
      <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible" fill="none" aria-hidden>
        <circle className="sc-fill" cx="32" cy="32" r="29" />
        <circle className="sc-ring" cx="32" cy="32" r="29" pathLength={1} />
        <path className="sc-tick" d="M19.5 33.5 28 42l16.5-18.5" pathLength={1} />
      </svg>
    </span>
  );
}
