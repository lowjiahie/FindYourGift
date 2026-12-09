"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, Camera, Clock, Gift, Heart, Hourglass, KeyRound, Lightbulb, PartyPopper, Undo2, QrCode, Snowflake,
  Sparkles, Timer, type LucideIcon,
} from "lucide-react";
import { checkinPhotoUrl, giftPhotoUrl } from "@/lib/supabase";
import { clock, num } from "@/lib/format";
import type { WallData } from "@/lib/types";
import { Celebrate, CompanyLogo, Lights } from "@/components/Festive";

export type Recent = WallData["recent"][number];

/** What the big screen shows, given the latest data. */
export function WallView({ wall, now, toast }: { wall: WallData; now: number; toast: Recent | null }) {
  const phase = wall.event.phase;
  const start = wall.event.hunt_started_at ? new Date(wall.event.hunt_started_at).getTime() : null;
  const pct = wall.total ? (wall.checked_in / wall.total) * 100 : 0;
  const waiting = Math.max(0, wall.total - wall.checked_in);

  return (
    <main className="relative h-dvh overflow-hidden">
      <BigSnow />
      <div className="absolute inset-x-0 top-0 z-10"><Lights /></div>
      <Characters />
      {toast && <Spotlight r={toast} />}

      {/* Laid out once at 1920 x 1080, then scaled to fit any screen without scrolling. */}
      <Stage>

      <div className="relative z-10 grid h-full grid-cols-[420px_minmax(0,1fr)_340px] gap-8 overflow-hidden px-8 pb-6 pt-8">
        {/* left: title, counter, how to claim */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <Link href="/host" className="flex min-h-11 items-center gap-1.5 rounded-xl border-[1.5px] border-cream/35 bg-cream/5 px-3 text-sm font-semibold hover:bg-cream/15">
              <ArrowLeft size={16} aria-hidden="true" /> Host
            </Link>
            <CompanyLogo />
          </div>
          <div>
            <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.15em] text-gold"><span className="live-dot h-2.5 w-2.5 rounded-full bg-berry" aria-hidden="true" /> Live from the tree</p>
            <h1 className="font-serif text-[2rem] font-bold leading-tight">{wall.event.name}</h1>
          </div>

          <div className="flex flex-col gap-2 rounded-3xl bg-pine-dark/70 px-5 py-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-cream/75"><Gift size={18} className="text-gold" aria-hidden="true" /> Gifts claimed</p>
            <p className="flex items-baseline gap-3">
              <span key={wall.checked_in} className="pop font-serif text-6xl font-bold leading-none text-gold">{wall.checked_in}</span>
              <span className="text-3xl text-cream/70">/ {wall.total}</span>
            </p>
            <div className="h-4 overflow-hidden rounded-full bg-cream/10">
              <div className="h-full rounded-full bg-gradient-to-r from-gold to-[#f2c35b] transition-all duration-1000" style={{ width: `${pct}%` }} />
            </div>
            <p className="flex items-center gap-2 text-lg text-cream/85">
              {phase === "setup" && <><Hourglass size={20} className="spin-slow text-gold" aria-hidden="true" /> Waiting for the draw</>}
              {phase === "hiding" && <><QrCode size={20} className="text-gold" aria-hidden="true" /> {wall.hidden} of {wall.total} cards hidden · hunt starts soon!</>}
              {phase === "hunting" && start && <><Timer size={20} className="text-gold" aria-hidden="true" /> Hunt time <b className="tabular-nums">{clock((now - start) / 1000)}</b></>}
              {phase === "ended" && <><PartyPopper size={20} className="wiggle text-gold" aria-hidden="true" /> That&apos;s a wrap. Merry Christmas!</>}
            </p>
          </div>

          <Baubles />
          <Ticker wall={wall} />

          {(phase === "hunting" || phase === "hiding") && (
            <div className="mt-auto flex flex-col gap-2.5 rounded-3xl bg-cream px-5 py-4 text-ink shadow-2xl">
              <p className="font-serif text-3xl font-bold">How to claim</p>
              <HowStep icon={QrCode} n={1}>Find the public QR code</HowStep>
              <HowStep icon={KeyRound} n={2}>Scan it and get your private code</HowStep>
              <HowStep icon={Gift} n={3}>Find the gift with that private code at the tree</HowStep>
              <HowStep icon={Camera} n={4}>Type the private code in + snap a photo</HowStep>
            </div>
          )}
        </section>

        {/* centre: the photo wall is the star of the show */}
        <PhotoWall wall={wall} now={now} />

        {/* right: latest check-ins, then the tree */}
        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 font-serif text-3xl font-bold"><Sparkles size={24} className="sparkle text-gold" aria-hidden="true" /> Just claimed</h2>
            {wall.recent[0] ? (
              <div key={`${wall.recent[0].number}-${wall.recent[0].checked_in_at}`} className="pop flex flex-col gap-2 rounded-2xl bg-berry p-5 shadow-xl">
                <p className="text-xl"><strong>{first(wall.recent[0].name)} {num(wall.recent[0].number)}</strong></p>
                <p className="flex items-center gap-2 text-cream/90"><Clock size={16} aria-hidden="true" /> {wall.recent[0].seconds != null ? `Found in ${clock(wall.recent[0].seconds)}` : "Found their gift"}</p>
                {wall.recent[0].thanks && <p className="font-hand text-2xl leading-tight">&ldquo;{wall.recent[0].thanks}&rdquo;</p>}
              </div>
            ) : (
              <p className="flex items-center gap-2 text-cream/70"><Hourglass size={18} className="spin-slow" aria-hidden="true" /> Nobody yet. Who will be first?</p>
            )}
            <ul className="flex flex-col">
              {wall.recent.slice(1, 6).map((r) => (
                <li key={`${r.number}-${r.checked_in_at}`} className="flex items-center gap-2 border-b border-cream/15 py-2.5">
                  <Gift size={16} className="text-gold" aria-hidden="true" /> {first(r.name)} {num(r.number)}
                  <span className="ml-auto text-sm tabular-nums text-cream/60">{r.seconds != null ? clock(r.seconds) : ""}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-auto">
            <BigTree progress={pct / 100} gifts={waiting} done={phase === "ended" || (wall.total > 0 && waiting === 0)} />
          </div>
        </section>
      </div>
      </Stage>
    </main>
  );
}

const first = (name: string) => name.split(" ")[0];

const W = 1920;
const H = 1080;

/** A fixed 1920 x 1080 canvas, scaled down or up to fit the window exactly. */
function Stage({ children }: { children: React.ReactNode }) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div className="absolute left-1/2 top-1/2" style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }}>
      {children}
    </div>
  );
}

/** A row of baubles hanging on strings, gently swinging. Decorative only. */
function Baubles() {
  const balls = [
    { color: "#c8102e", len: 34, size: 34 },
    { color: "#d4a64a", len: 62, size: 28 },
    { color: "#3fa877", len: 22, size: 38 },
    { color: "#8ecbff", len: 50, size: 26 },
    { color: "#c8102e", len: 30, size: 32 },
    { color: "#d4a64a", len: 56, size: 30 },
  ];
  return (
    <div aria-hidden="true" className="-mt-2 flex h-28 justify-around">
      {balls.map((b, i) => (
        <span key={i} className="swing flex flex-col items-center" style={{ animationDelay: `${-i * 0.55}s`, animationDuration: `${2.8 + (i % 3) * 0.5}s` }}>
          <span className="w-px bg-cream/40" style={{ height: b.len }} />
          <span className="h-2 w-3 rounded-sm bg-[#c9a24a]" />
          <span className="relative rounded-full shadow-lg" style={{ width: b.size, height: b.size, background: `radial-gradient(circle at 32% 30%, #ffffffcc 0 12%, ${b.color} 40%, #00000055 100%)` }}>
            <Sparkles size={10} className="sparkle absolute right-1 top-1 text-white" style={{ animationDelay: `${i * 0.4}s` }} />
          </span>
        </span>
      ))}
    </div>
  );
}

/** Live facts and friendly tips, one at a time. */
function Ticker({ wall }: { wall: WallData }) {
  const [i, setI] = useState(0);
  const out = Math.max(0, wall.total - wall.found);
  const items: { icon: LucideIcon; text: string }[] = [
    ...(wall.event.phase === "hunting" ? [{ icon: QrCode, text: `${wall.found} cards found · ${out} still out there` }] : []),
    ...(wall.event.phase === "hiding" ? [{ icon: QrCode, text: `${wall.hidden} of ${wall.total} QR cards hidden so far` }] : []),
    ...(wall.fastest ? [{ icon: Timer, text: `Fastest finder: ${first(wall.fastest.name)} ${num(wall.fastest.number)} · ${clock(wall.fastest.seconds)}` }] : []),
    { icon: Camera, text: "Stuck? Your Santa can reveal a photo of the spot" },
    { icon: Undo2, text: "Wrong card? Put it back exactly where you found it" },
    { icon: Lightbulb, text: `Hint 2 opens at ${wall.event.hint2_after_min ?? 15} min, hint 3 at ${wall.event.hint3_after_min ?? 30} min` },
    { icon: Heart, text: "Got your gift? Thank your Santa in the Tree tab" },
  ];
  useEffect(() => {
    const t = setInterval(() => setI((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, []);
  const at = i % items.length;
  const { icon: Icon, text } = items[at];
  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-gold/30 bg-pine-dark/60 px-5 py-4" aria-live="polite">
      <div key={at} className="fade-in flex min-h-16 items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold text-[#1b140a]"><Icon size={24} aria-hidden="true" /></span>
        <p className="text-xl font-semibold leading-snug">{text}</p>
      </div>
      <div className="flex justify-center gap-1.5" aria-hidden="true">
        {items.map((_, n) => <span key={n} className={`h-1.5 rounded-full transition-all duration-500 ${n === at ? "w-6 bg-gold" : "w-1.5 bg-cream/25"}`} />)}
      </div>
    </div>
  );
}
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A decorated tree: twinkling bulbs, a star that glows brighter as gifts are claimed, and the gifts still waiting under it. */
function BigTree({ progress, gifts, done }: { progress: number; gifts: number; done: boolean }) {
  const bulbs = [
    [200, 118], [178, 150], [224, 158], [150, 200], [250, 196], [200, 214], [130, 262], [184, 270], [236, 262], [276, 252],
    [110, 318], [160, 330], [214, 324], [264, 330], [300, 312], [96, 372], [146, 384], [200, 378], [254, 386], [308, 372],
  ];
  const colors = ["#ff5a6e", "#ffd166", "#7ee0a8", "#8ecbff", "#fff8ec"];
  const shown = Math.min(gifts, 14);
  return (
    <div className="relative flex w-full flex-col items-center" aria-label={`Christmas tree. ${gifts} gifts still waiting.`} role="img">
      <span aria-hidden="true" className="pointer-events-none absolute -left-3 bottom-8 z-10 text-7xl leading-none drop-shadow-xl">
        <span className="sway-slow inline-block">🦌</span>
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute -right-3 bottom-8 z-10 flex flex-col items-end">
        <span className="bubble mb-1 mr-8 whitespace-nowrap rounded-2xl rounded-br-sm bg-cream px-3 py-1 font-hand text-xl text-ink shadow-xl">Merry Christmas!</span>
        <span className="sway-slow text-8xl leading-none drop-shadow-xl">⛄</span>
      </span>
      <svg viewBox="0 0 400 470" className="max-h-[360px] w-full">
        <defs>
          <linearGradient id="tree" x1="0" x2="1">
            <stop offset="0" stopColor="#2f8f62" /><stop offset="0.5" stopColor="#1e6b4f" /><stop offset="1" stopColor="#174f3a" />
          </linearGradient>
        </defs>
        <rect x="182" y="410" width="36" height="48" rx="4" fill="#6b4a2b" />
        <path d="M200 70 L260 160 L235 160 L300 250 L268 250 L340 350 L300 350 L370 420 L30 420 L100 350 L60 350 L132 250 L100 250 L165 160 L140 160 Z" fill="url(#tree)" />
        {/* garlands */}
        {["M150 178 Q200 205 250 176", "M118 268 Q200 302 282 266", "M84 362 Q200 404 316 360"].map((d, i) => (
          <path key={d} d={d} fill="none" stroke="#d4a64a" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 10" opacity="0.9" style={{ animationDelay: `${i * 0.3}s` }} className="bulb" />
        ))}
        {bulbs.map(([x, y], i) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={i % 4 === 0 ? 9 : 7} fill={colors[i % colors.length]} className="bulb" style={{ animationDelay: `${(i % 5) * 0.32}s` }} />
        ))}
        {/* star: brighter as more gifts are claimed */}
        <g className={done || progress > 0 ? "star-glow" : ""} style={{ opacity: 0.45 + progress * 0.55 }}>
          <path d="M200 22 L211 52 L243 53 L218 72 L227 103 L200 85 L173 103 L182 72 L157 53 L189 52 Z" fill="#f2c35b" />
        </g>
      </svg>
      {/* gifts still waiting under the tree */}
      <div className="-mt-8 flex max-w-[300px] flex-wrap items-end justify-center gap-1">
        {Array.from({ length: shown }, (_, i) => (
          <Gift key={i} size={i % 3 === 0 ? 26 : 20} strokeWidth={1.6} aria-hidden="true"
            className="bob drop-shadow" style={{ color: ["#ff5a6e", "#ffd166", "#8ecbff", "#fff8ec", "#7ee0a8"][i % 5], animationDelay: `${(i % 7) * 0.3}s` }} />
        ))}
        {gifts > shown && <span className="self-center text-lg font-semibold text-cream/80">+{gifts - shown}</span>}
      </div>
      <p className="mt-2 flex items-center gap-2 text-base text-cream/80">
        {done ? <><PartyPopper size={20} className="wiggle text-gold" aria-hidden="true" /> Every gift has found its home!</>
          : <><Gift size={20} className="text-gold" aria-hidden="true" /> {plural(gifts, "gift")} waiting under the tree</>}
      </p>
    </div>
  );
}

/** Santa's sleigh flying over now and then. Decorative only. */
function Characters() {
  return (
    <div aria-hidden="true">
      <div className="sleigh flex items-center text-6xl">
        <span className="sleigh-trail mr-2 text-2xl text-gold">✨</span>
        <span className="sleigh-trail mr-1 text-xl text-gold" style={{ animationDelay: "0.3s" }}>✦</span>
        <span className="relative inline-block -scale-x-100 text-7xl">🛷</span>
        <span className="relative -ml-12 -mt-6 text-6xl">🎅</span>
        <span className="ml-4 inline-block -scale-x-100">🦌</span>
        <span className="ml-1 inline-block -scale-x-100">🦌</span>
        <span className="ml-1 inline-block -scale-x-100">🦌</span>
      </div>
    </div>
  );
}

/** Thick, slow snowfall for a big screen. Positions are fixed so the server and browser agree. */
function BigSnow() {
  return (
    <div aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <span key={i} className="flake" style={{
          left: `${(i * 37) % 100}%`,
          animationDelay: `${-((i * 1.7) % 14)}s`,
          animationDuration: `${10 + (i % 6) * 2.5}s`,
          opacity: 0.35 + (i % 4) * 0.15,
        }}>
          <Snowflake size={10 + (i % 5) * 5} />
        </span>
      ))}
    </div>
  );
}

/** Full-screen moment when someone new checks in. */
function Spotlight({ r }: { r: Recent }) {
  const url = checkinPhotoUrl(r.photo);
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center pt-16" role="status">
      <Celebrate />
      <div className="toast-in flex items-center gap-6 rounded-3xl bg-cream px-8 py-6 text-ink shadow-2xl">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL
          <img src={url} alt="" className="h-28 w-28 rounded-2xl object-cover" />
        ) : (
          <span className="flex h-28 w-28 items-center justify-center rounded-2xl bg-berry text-white"><Gift size={56} aria-hidden="true" /></span>
        )}
        <div>
          <p className="flex items-center gap-2 text-lg font-bold uppercase tracking-wider text-berry"><PartyPopper size={22} aria-hidden="true" /> Gift claimed!</p>
          <p className="font-serif text-5xl font-bold">{first(r.name)} {num(r.number)}</p>
          {r.seconds != null && <p className="text-xl text-ink-soft">Found in {clock(r.seconds)}</p>}
        </div>
      </div>
    </div>
  );
}

type Shot = { key: string; name: string; number: number; url: string | null; at: string; seconds: number | null; thanks: string | null };
type Mode = "checkins" | "gifts";

/** The check-in wall and, once people share unboxing photos, the gift photo wall, taking turns. */
function PhotoWall({ wall, now }: { wall: WallData; now: number }) {
  const checkins: Shot[] = wall.recent.map((r) => ({
    key: `c${r.number}-${r.checked_in_at}`, name: r.name, number: r.number, url: checkinPhotoUrl(r.photo),
    at: r.checked_in_at, seconds: r.seconds, thanks: r.thanks,
  }));
  const gifts: Shot[] = (wall.gift_photos ?? []).map((g) => ({
    key: `g${g.id}`, name: g.name, number: g.number, url: giftPhotoUrl(g.photo), at: g.created_at, seconds: null, thanks: null,
  }));
  const [mode, setMode] = useState<Mode>("checkins");
  const hasGifts = gifts.length > 0;
  // Take turns every 45 s once there are unboxing photos; a click switches straight away
  // and the 45 s start again from there.
  useEffect(() => {
    if (!hasGifts) return;
    const t = setTimeout(() => setMode((m) => (m === "checkins" ? "gifts" : "checkins")), 45000);
    return () => clearTimeout(t);
  }, [hasGifts, mode]);
  return <Slides key={mode} mode={mode} list={mode === "gifts" ? gifts : checkins} onSwitch={setMode} now={now} />;
}

/** One big photo at a time, slowly zooming, with the rest as polaroids underneath. New ones jump to the front. */
function Slides({ mode, list, onSwitch, now }: { mode: Mode; list: Shot[]; onSwitch: (m: Mode) => void; now: number }) {
  const [idx, setIdx] = useState(0);
  const newest = list[0]?.key ?? "";
  const gifts = mode === "gifts";

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new photo takes the spotlight
    setIdx(0);
    if (list.length < 2) return;
    // Rotate through the newest eight, the ones shown as thumbnails.
    const count = Math.min(8, list.length);
    const t = setInterval(() => setIdx((i) => (i + 1) % count), 6500);
    return () => clearInterval(t);
  }, [newest, list.length]);

  const heading = (
    <h2 className="flex items-center gap-3 font-serif text-4xl font-bold">
      {gifts ? <Gift size={34} className="text-gold" aria-hidden="true" /> : <Camera size={34} className="text-gold" aria-hidden="true" />}
      {gifts ? "Gift photo wall" : "Check-in wall"}
      <span className="flex gap-1.5 font-sans text-base font-semibold" role="group" aria-label="Choose a photo wall">
        {([["checkins", "At the tree"], ["gifts", "Unboxed"]] as [Mode, string][]).map(([m, label]) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => onSwitch(m)}
            className={`min-h-10 rounded-full px-4 py-1 transition-colors ${mode === m ? "bg-gold text-[#1b140a]" : "bg-cream/10 text-cream/70 hover:bg-cream/20"}`}>
            {label}
          </button>
        ))}
      </span>
      <span className="ml-auto rounded-full bg-cream/10 px-4 py-1 font-sans text-lg font-semibold text-cream/80">{list.length} {list.length === 1 ? "photo" : "photos"}</span>
    </h2>
  );

  if (list.length === 0)
    return (
      <section className="flex min-w-0 flex-col gap-5" aria-label="Photo wall">
        {heading}
        <div className="flex flex-1 flex-col items-center justify-center gap-5 rounded-[2rem] border-2 border-dashed border-cream/25 p-10 text-center">
          <span className="bob flex h-28 w-28 items-center justify-center rounded-full bg-cream/10 text-gold"><Camera size={56} aria-hidden="true" /></span>
          <p className="flex items-center gap-2 text-2xl text-cream/75"><Sparkles size={24} className="sparkle text-gold" aria-hidden="true" /> {gifts ? "Unboxing photos show up here once gifts are opened." : "Every claimed gift gets its photo up here."}</p>
        </div>
      </section>
    );

  const f = list[Math.min(idx, list.length - 1)];
  const fresh = now - new Date(f.at).getTime() < 3 * 60 * 1000;
  return (
    <section className="flex min-w-0 flex-col gap-5" aria-label="Photo wall">
      {heading}

      <figure key={f.key} className="fade-in relative mx-auto flex w-full max-w-[880px] flex-col gap-3 rounded-lg bg-cream p-4 pb-5 shadow-2xl" style={{ rotate: idx % 2 ? "0.8deg" : "-0.8deg" }}>
        <span aria-hidden="true" className="absolute -top-3 left-1/2 h-7 w-32 -translate-x-1/2 -rotate-2 bg-cream/60 shadow" />
        <div className="relative h-[520px] w-full overflow-hidden rounded">
          {f.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL
            <img src={f.url} alt={gifts ? `${f.name} unboxing their gift` : `${f.name} at the tree`} className="kenburns h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-pine-light text-cream">
              <Gift size={120} strokeWidth={1.3} className="bob" aria-hidden="true" />
              <span className="text-xl font-semibold">Claimed without a photo</span>
            </div>
          )}
          {fresh && (
            <span className="pop absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-berry px-4 py-1.5 text-lg font-bold text-white shadow-lg">
              <Sparkles size={18} aria-hidden="true" /> Just now
            </span>
          )}
        </div>
        <figcaption className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 px-1 text-sticky-ink">
          <span className="font-hand text-5xl leading-none">{first(f.name)} · {num(f.number)}</span>
          {gifts && <span className="flex items-center gap-1.5 text-xl font-semibold text-ink-soft"><Gift size={20} aria-hidden="true" /> unboxed!</span>}
          {f.seconds != null && <span className="flex items-center gap-1.5 text-xl font-semibold text-ink-soft"><Clock size={20} aria-hidden="true" /> found in {clock(f.seconds)}</span>}
          {f.thanks && <span className="w-full font-hand text-3xl leading-tight text-berry">&ldquo;{f.thanks}&rdquo;</span>}
        </figcaption>
      </figure>

      {list.length > 1 && (
        <ol className="grid grid-cols-8 gap-3" aria-label="All photos">
          {list.slice(0, 8).map((r, i) => {
            const on = i === idx;
            return (
              <li key={r.key}>
                <button type="button" onClick={() => setIdx(i)} aria-current={on ? "true" : undefined}
                  className={`flex w-full flex-col gap-1 rounded-md bg-cream p-1.5 pb-1 shadow-lg transition-all duration-500 ${on ? "scale-105 ring-4 ring-gold" : "opacity-75 hover:opacity-100"}`}
                  style={{ rotate: `${[-2, 1.5, -1, 2, 1, -2.5][i % 6]}deg` }}>
                  {r.url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL
                    <img src={r.url} alt="" className="aspect-square w-full rounded object-cover" />
                  ) : (
                    <span className="flex aspect-square w-full items-center justify-center rounded bg-pine-light text-cream"><Gift size={28} aria-hidden="true" /></span>
                  )}
                  <span className="truncate text-center font-hand text-lg leading-none text-sticky-ink">{first(r.name)} · {num(r.number)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function HowStep({ icon: Icon, n, children }: { icon: LucideIcon; n: number; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-4 text-[22px] font-medium leading-snug">
      <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-pine text-gold">
        <Icon size={28} aria-hidden="true" />
        <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-berry text-sm font-bold text-white">{n}</span>
      </span>
      <span>{children}</span>
    </p>
  );
}

