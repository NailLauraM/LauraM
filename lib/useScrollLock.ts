"use client";
import { useEffect } from "react";

// Trava a rolagem da página ao fundo (pop-ups). Usa position:fixed no body, que também funciona no iOS Safari,
// compensa a barra de rolagem do desktop para o layout não "pular" e devolve a posição ao destravar.
// Contador: vários pop-ups abertos ao mesmo tempo só destravam quando o último fechar.
let locks = 0;
let saved: { y: number; style: Partial<CSSStyleDeclaration> } | null = null;

function lock() {
  if (locks++ > 0) return;
  const b = document.body, de = document.documentElement;
  const y = window.scrollY;
  const bar = Math.max(0, window.innerWidth - de.clientWidth);
  saved = { y, style: { position: b.style.position, top: b.style.top, left: b.style.left, right: b.style.right, width: b.style.width, overflow: b.style.overflow, paddingRight: b.style.paddingRight } };
  const pad = parseFloat(getComputedStyle(b).paddingRight) || 0;
  b.style.position = "fixed"; b.style.top = `-${y}px`; b.style.left = "0"; b.style.right = "0"; b.style.width = "100%"; b.style.overflow = "hidden";
  if (bar) b.style.paddingRight = `${pad + bar}px`;
}

function unlock() {
  if (--locks > 0 || !saved) return;
  const { y, style } = saved; saved = null; locks = 0;
  Object.assign(document.body.style, style);
  window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
}

export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    lock();
    return unlock;
  }, [active]);
}
