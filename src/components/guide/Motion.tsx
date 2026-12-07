"use client";

import { useEffect, useRef, useState } from "react";
import { ScanLine, ShoppingBag, TreePine } from "lucide-react";

const chapterIcons = { bag: ShoppingBag, tree: TreePine, scan: ScanLine };

/** Fades and slides its content in the first time it scrolls into view. */
export function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${inView ? "in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** Sticky bar with the three chapters: shows where you are, tap to jump. */
export function ChapterNav({ chapters }: { chapters: { id: string; label: string; icon: keyof typeof chapterIcons }[] }) {
  const [active, setActive] = useState(chapters[0].id);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    chapters.forEach((c) => { const el = document.getElementById(c.id); if (el) io.observe(el); });
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, [chapters]);

  return (
    <nav aria-label="Guide chapters" className="sticky top-0 z-30 -mx-5 border-b border-cream/10 bg-pine/95 px-3 pb-2 pt-2 backdrop-blur">
      <div className="flex gap-1">
        {chapters.map(({ id, label, icon }, i) => {
          const on = id === active;
          const Icon = chapterIcons[icon];
          return (
            <button key={id} type="button" aria-current={on ? "step" : undefined}
              onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors ${on ? "bg-gold text-[#1b140a]" : "text-cream/70 hover:bg-cream/10"}`}>
              <Icon size={16} aria-hidden="true" /> {i + 1}. {label}
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-cream/10">
        <div className="h-full bg-gold transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>
    </nav>
  );
}

/** A number that shuffles like a draw, then settles. Repeats every few seconds. */
export function RollingNumber({ value, className = "" }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let spin: ReturnType<typeof setInterval> | undefined;
    const cycle = () => {
      let n = 0;
      spin = setInterval(() => {
        n++;
        setShown(n > 12 ? value : 1 + Math.floor(Math.random() * 30));
        if (n > 12) clearInterval(spin);
      }, 80);
    };
    cycle();
    const every = setInterval(cycle, 5000);
    return () => { clearInterval(every); if (spin) clearInterval(spin); };
  }, [value]);
  return <span className={`tabular-nums ${className}`}>#{String(shown).padStart(2, "0")}</span>;
}
