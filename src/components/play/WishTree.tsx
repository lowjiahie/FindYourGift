"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Dices, Gift, Hand, Heart, Lock, Star, X } from "lucide-react";
import { errorText, supabase } from "@/lib/supabase";
import type { TreeWish, WallData } from "@/lib/types";
import { useDemo } from "@/lib/demo";

const COLORS = ["#c8102e", "#d4a64a", "#fff8ec", "#9fd3e6", "#e2b75a", "#a90d26", "#7cc4a4"];
/** Presents drawn under the tree; past this the count says the rest. */
const MAX_DRAWN_GIFTS = 14;
const READ_KEY = "fyg-wish-read";

/** Spots for n baubles: rows widening down the tree, as % of the tree box. */
export function baubleSpots(n: number) {
  let rows = 1;
  while ((rows * (rows + 1)) / 2 < n) rows++;
  const spots: { x: number; y: number }[] = [];
  for (let r = 0; r < rows && spots.length < n; r++) {
    const y = 22 + ((r + 0.5) / rows) * 58;
    const half = ((y - 8) / 80) * 36; // the tree's half-width at this height
    const left = n - spots.length;
    const count = Math.min(r + 1, left);
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? 50 : 50 - half + ((i + 0.5) / count) * half * 2;
      spots.push({ x, y: y + (i % 2 ? 2 : -2) });
    }
  }
  return { spots, size: rows <= 4 ? 38 : rows <= 6 ? 32 : rows <= 8 ? 28 : 24 };
}

function loadRead(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? "[]")); } catch { return new Set(); }
}

/** Everyone's wishes, anonymous, hanging on a tree, with the gifts piling up underneath. Tap a bauble to read one. */
export function WishTree({ wall }: { wall: WallData | null }) {
  const demo = useDemo();
  const [loaded, setWishes] = useState<TreeWish[] | null>(null);
  const wishes = demo ? demo.wishes : loaded;
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [read, setRead] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    const { data, error } = await supabase().rpc("wish_tree");
    if (error) setErr(errorText(error));
    else { setErr(null); setWishes(data as TreeWish[]); }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from localStorage
    setRead(loadRead());
    if (demo) return; // host walkthrough: made-up wishes
    void load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load, demo]);

  const show = (i: number) => {
    if (!wishes?.length) return;
    const k = (i + wishes.length) % wishes.length;
    setOpen(k);
    setRead((old) => {
      if (old.has(wishes[k].id)) return old;
      const next = new Set(old).add(wishes[k].id);
      try { localStorage.setItem(READ_KEY, JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  };

  const surprise = () => {
    if (!wishes?.length) return;
    const all = wishes.map((_, i) => i);
    const fresh = all.filter((i) => !read.has(wishes[i].id) && !wishes[i].mine);
    const pool = fresh.length ? fresh : all;
    show(pool[Math.floor(Math.random() * pool.length)]);
  };

  if (!wishes) {
    return err ? <p role="alert" className="text-sm font-semibold text-[#ffc2cc]">{err}</p> : null;
  }

  const unread = wishes.filter((w) => !w.mine && !read.has(w.id)).length;
  const total = wall?.total ?? 0;
  const gifts = Math.min(wall?.at_tree ?? 0, total);

  return (
    <section className="flex flex-col gap-3" aria-labelledby="wish-tree-title">
      <div className="min-w-0">
        <h2 id="wish-tree-title" className="font-serif text-2xl font-bold leading-tight">Wish tree</h2>
        <p className="text-[13px] text-cream/65">
          {wishes.length === 0 ? "No wishes yet" : `${wishes.length} wish${wishes.length === 1 ? "" : "es"} hanging · no names`}
          {unread > 0 && <> · <span className="font-semibold text-gold">{unread} new</span></>}
        </p>
      </div>

      {total > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl bg-pine-dark/70 p-3.5">
          <p className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 font-semibold"><Gift size={16} className="text-gold" aria-hidden="true" /> Gifts under the tree</span>
            <strong className="font-serif text-xl tabular-nums text-gold">{gifts} / {total}</strong>
          </p>
          <div className="h-2.5 overflow-hidden rounded-full bg-cream/10" aria-hidden="true">
            <div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${(gifts / total) * 100}%` }} />
          </div>
        </div>
      )}

      <Tree wishes={wishes} read={read} gifts={gifts} onOpen={show} />

      {wishes.length === 0 ? (
        <p className="text-center text-sm text-cream/75">Wishes hang here as people write them. Write yours in <strong>My gift wish</strong> on Home.</p>
      ) : (
        <>
          <p className="flex items-center justify-center gap-1.5 text-[13px] font-semibold text-cream/75">
            <Hand size={15} className="bob" aria-hidden="true" /> Tap a bauble to read a wish
          </p>
          <button type="button" onClick={surprise}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-cream/30 font-semibold hover:bg-cream/10">
            <Dices size={18} aria-hidden="true" /> Surprise me
          </button>
        </>
      )}

      <p className="flex items-start gap-2 text-[12px] leading-snug text-cream/55">
        <Lock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
        No names, no numbers. Everyone gets the baubles in a different order, so where a wish hangs says nothing about who wrote it.
      </p>

      {open !== null && wishes[open] && (
        <WishSheet wish={wishes[open]} index={open} total={wishes.length}
          onPrev={() => show(open - 1)} onNext={() => show(open + 1)} onClose={() => setOpen(null)} />
      )}
    </section>
  );
}

/** Where present k of n sits under the tree, in tree-box units: left and right of the trunk, back row first. */
function giftSpot(k: number) {
  const side = k % 2 ? 1 : -1;
  const slot = Math.floor(k / 2);           // 0..6 on each side
  const row = slot % 2;                      // two rows, the front one lower
  const x = 50 + side * (9 + Math.floor(slot / 2) * 10 + row * 5);
  return { x, y: 89 + row * 5, w: 8 + (k % 3), h: 7 + ((k + 1) % 3), color: COLORS[k % COLORS.length] };
}

function Tree({ wishes, read, gifts, onOpen }: { wishes: TreeWish[]; read: Set<string>; gifts: number; onOpen: (i: number) => void }) {
  const { spots, size } = baubleSpots(wishes.length);
  const drawn = Math.min(gifts, MAX_DRAWN_GIFTS);
  return (
    <div className="relative mx-auto aspect-[1/1.05] w-full max-w-[340px]">
      <svg viewBox="0 0 100 105" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect x="45.5" y="86" width="9" height="11" rx="1" fill="#6b4226" />
        <path d="M50 8 L24 38 L34 38 L15 62 L28 62 L8 88 L92 88 L72 62 L85 62 L66 38 L76 38 Z" fill="#1e6b4f" />
        <path d="M50 8 L24 38 L34 38 L15 62 L28 62 L8 88 L50 88 Z" fill="#247a5a" />
        <path d="M27 35 Q50 45 73 33 M19 59 Q50 71 81 57 M12 85 Q50 96 88 84" stroke="#d4a64a" strokeWidth="0.7" fill="none"
          strokeDasharray="0.6 2.2" strokeLinecap="round" opacity="0.85" />
        {Array.from({ length: drawn }, (_, k) => {
          const g = giftSpot(k);
          const ribbon = g.color === "#c8102e" || g.color === "#a90d26" ? "#d4a64a" : "#c8102e";
          return (
            <g key={k} className="pop" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
              <rect x={g.x - g.w / 2} y={g.y} width={g.w} height={g.h} rx="0.8" fill={g.color} />
              <rect x={g.x - 0.8} y={g.y} width="1.6" height={g.h} fill={ribbon} />
              <rect x={g.x - g.w / 2} y={g.y + g.h / 2 - 0.7} width={g.w} height="1.4" fill={ribbon} opacity="0.85" />
            </g>
          );
        })}
      </svg>
      {gifts > MAX_DRAWN_GIFTS && (
        <span className="absolute bottom-0 right-0 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-[#1b140a]">+{gifts - MAX_DRAWN_GIFTS}</span>
      )}
      <Star size={30} className="sparkle absolute left-1/2 top-[1%] -translate-x-1/2 fill-gold text-gold drop-shadow-[0_0_8px_rgb(212_166_74/0.8)]" aria-hidden="true" />
      <ul>
        {wishes.map((w, i) => (
          <li key={w.id} className="absolute" style={{ left: `${spots[i].x}%`, top: `${spots[i].y}%`, width: size, height: size, margin: `${-size / 2}px 0 0 ${-size / 2}px` }}>
            <button type="button" onClick={() => onOpen(i)} aria-label={w.mine ? "Your wish" : `Wish ${i + 1}${read.has(w.id) ? ", read" : ""}`}
              className={`swing relative block h-full w-full rounded-full transition-[scale,opacity] hover:scale-110 ${read.has(w.id) && !w.mine ? "opacity-55" : ""}`}
              style={{ background: COLORS[i % COLORS.length], animationDelay: `${-(i * 0.37) % 3}s`,
                boxShadow: "inset -4px -5px 0 rgb(0 0 0 / 0.18), inset 3px 3px 0 rgb(255 255 255 / 0.35), 0 4px 8px rgb(0 0 0 / 0.3)" }}>
              <span aria-hidden="true" className="absolute -top-[5px] left-1/2 h-[6px] w-[9px] -translate-x-1/2 rounded-t-sm bg-gold" />
              {w.mine && (
                <span aria-hidden="true" className="absolute -right-3 -top-3 rounded-full bg-cream px-1.5 py-px text-[9px] font-bold text-pine shadow">You</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WishSheet({ wish, index, total, onPrev, onNext, onClose }: {
  wish: TreeWish; index: number; total: number; onPrev: () => void; onNext: () => void; onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const startX = useRef<number | null>(null);
  const handlers = useRef({ onPrev, onNext, onClose });
  useEffect(() => { handlers.current = { onPrev, onNext, onClose }; });

  // Once per opening: focus Close, take keys, and hand focus back to the bauble afterwards.
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") handlers.current.onClose();
      else if (e.key === "ArrowLeft") handlers.current.onPrev();
      else if (e.key === "ArrowRight") handlers.current.onNext();
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); back?.focus?.(); };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#05140e]/60" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="wish-sheet-title" onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => { startX.current = e.clientX; }}
        onPointerUp={(e) => {
          if (startX.current !== null && Math.abs(e.clientX - startX.current) > 50) (e.clientX < startX.current ? onNext : onPrev)();
          startX.current = null;
        }}
        className="sheet-up flex w-full max-w-md flex-col gap-3 rounded-t-3xl bg-cream px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2.5 text-ink shadow-2xl">
        <span aria-hidden="true" className="h-1.5 w-10 self-center rounded-full bg-ink/20" />
        <div className="flex items-center justify-between">
          <p id="wish-sheet-title" className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-berry">
            <Heart size={14} aria-hidden="true" /> Wish {index + 1} of {total}
          </p>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/[0.07] hover:bg-ink/15">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div key={wish.id} className="sticky-note pop -rotate-1 px-5 pb-5 pt-7">
          <p className="whitespace-pre-wrap break-words font-hand text-3xl leading-[1.08]">{wish.wish}</p>
        </div>
        {wish.mine ? (
          <p className="flex items-center gap-2 self-start rounded-lg bg-pine/[0.08] px-3 py-1.5 text-[12.5px] font-semibold text-pine">
            <Lock size={14} aria-hidden="true" /> This is your wish. Only you see this label.
          </p>
        ) : (
          <p className="flex items-center gap-2 text-[13px] text-ink-soft">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pine text-gold"><Gift size={14} aria-hidden="true" /></span>
            From someone at this party · anonymous
          </p>
        )}
        {total > 1 && (
          <div className="flex items-center gap-3">
            <button type="button" onClick={onPrev} aria-label="Previous wish"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-ink/20 hover:bg-ink/5">
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <p className="flex-1 text-center text-[12px] text-ink-soft">Swipe or use the arrows</p>
            <button type="button" onClick={onNext} aria-label="Next wish"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-ink/20 hover:bg-ink/5">
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
