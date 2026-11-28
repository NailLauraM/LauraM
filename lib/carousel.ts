"use client";
import { useStore } from "./data";

export type Slide = { id: string; src: string; caption: string };

// Conteúdo inicial. A Laura edita tudo isso no painel.
export const defaultSlides: Slide[] = [
  { id: "d1", src: "/images/unha-1.jpg", caption: "Nail art delicada" },
  { id: "d2", src: "/images/unha-2.jpg", caption: "Esmaltação com brilho" },
  { id: "d3", src: "/images/unha-3.jpg", caption: "Acabamento impecável" },
];

/** Slides do carrossel, salvos no banco. */
export function useCarousel() {
  const [slides, setSlides] = useStore<Slide[]>("laura:carousel", defaultSlides);
  const save = (next: Slide[]) => { setSlides(next); return true; };
  const reset = () => setSlides(defaultSlides);
  return { slides, save, reset };
}
