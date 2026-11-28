"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useCarousel } from "@/lib/carousel";

export default function Carousel() {
  const { slides } = useCarousel();
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  if (slides.length === 0) return null;

  const onScroll = () => {
    const el = ref.current; if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const step = first ? first.offsetWidth + 12 : 1;
    setActive(Math.min(slides.length - 1, Math.round(el.scrollLeft / step)));
  };
  const goTo = (i: number) => {
    const el = ref.current; if (!el) return;
    const child = el.children[i] as HTMLElement | undefined;
    child && el.scrollTo({ left: child.offsetLeft - el.offsetLeft, behavior: "smooth" });
  };

  return (
    <section aria-label="Serviços da Laura" className="min-w-0">
      <div className="mb-2.5 flex items-end justify-between px-1">
        <h2 className="text-base font-extrabold text-cocoa lg:text-lg">Nossos serviços</h2>
        <div className="flex gap-1.5" role="tablist" aria-label="Slides">
          {slides.map((s, i) => (
            <button key={s.id} role="tab" aria-selected={active === i} aria-label={`Slide ${i + 1}`} onClick={() => goTo(i)}
              className={`h-1.5 rounded-full transition-all ${active === i ? "w-5 bg-cocoa" : "w-1.5 bg-cocoa/25"}`} />
          ))}
        </div>
      </div>
      <div ref={ref} onScroll={onScroll}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overflow-y-hidden scroll-smooth px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:scroll-px-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
        {slides.map((s) => (
          <figure key={s.id} className="relative isolate h-40 w-[62%] shrink-0 snap-start overflow-hidden rounded-[1.75rem] bg-beige shadow-[0_14px_30px_-18px_rgba(74,50,30,0.6)] lg:h-44 lg:w-[38%]">
            <Image src={s.src} alt={s.caption} fill sizes="(min-width:1024px) 220px, 62vw" className="-z-10 object-cover" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/55 via-transparent to-transparent" />
            {s.caption && (
              <figcaption className="absolute inset-x-2 bottom-2 rounded-full border border-white/30 bg-ink/35 px-3.5 py-2 text-[13px] font-semibold text-white backdrop-blur-xl">{s.caption}</figcaption>
            )}
          </figure>
        ))}
      </div>
    </section>
  );
}
