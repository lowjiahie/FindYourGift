"use client";

import Link from "next/link";
import {
  ArrowLeft, Award as AwardIcon, Camera, Clock, Gift, Hourglass, KeyRound, MessageCircle, PartyPopper, QrCode, Snowflake,
  Sparkles, Timer, type LucideIcon,
} from "lucide-react";
import { checkinPhotoUrl } from "@/lib/supabase";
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
    <main className="relative min-h-dvh overflow-hidden">
      <BigSnow />
      <div className="relative z-10"><Lights /></div>
      {toast && <Spotlight r={toast} />}

      <div className="relative z-10 grid min-h-[calc(100dvh-16px)] grid-cols-1 gap-8 p-8 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)_minmax(280px,340px)]">
        {/* left: title, counter, how to claim */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-3">
            <Link href="/host" className="flex min-h-11 items-center gap-1.5 rounded-xl border-[1.5px] border-cream/35 bg-cream/5 px-3 text-sm font-semibold hover:bg-cream/15">
              <ArrowLeft size={16} aria-hidden="true" /> Host
            </Link>
            <CompanyLogo />
          </div>
          <div>
            <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.15em] text-gold"><span className="live-dot h-2.5 w-2.5 rounded-full bg-berry" aria-hidden="true" /> Live from the tree</p>
            <h1 className="font-serif text-5xl font-bold leading-tight">{wall.event.name}</h1>
          </div>

          <div className="flex flex-col gap-3 rounded-3xl bg-pine-dark/70 p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-cream/75"><Gift size={18} className="text-gold" aria-hidden="true" /> Gifts claimed</p>
            <p className="flex items-baseline gap-3">
              <span key={wall.checked_in} className="pop font-serif text-8xl font-bold leading-none text-gold">{wall.checked_in}</span>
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

          {(phase === "hunting" || phase === "hiding") && (
            <div className="mt-auto flex flex-col gap-3 rounded-3xl bg-cream p-5 text-ink shadow-2xl">
              <p className="font-serif text-2xl font-bold">How to claim</p>
              <HowStep icon={QrCode} n={1}>Find <b>your</b> QR card</HowStep>
              <HowStep icon={KeyRound} n={2}>Scan it to get your private code</HowStep>
              <HowStep icon={Gift} n={3}>Find the gift with that code here</HowStep>
              <HowStep icon={Camera} n={4}>Type the code in the <b>Tree</b> tab + photo</HowStep>
            </div>
          )}
        </section>

        {/* centre: the tree, then the photos */}
        <section className="flex min-w-0 flex-col items-center gap-6">
          <BigTree progress={pct / 100} gifts={waiting} done={phase === "ended" || (wall.total > 0 && waiting === 0)} />
          <div className="w-full">
            <h2 className="mb-4 flex items-center gap-2 font-serif text-3xl font-bold"><Camera size={26} className="text-gold" aria-hidden="true" /> Photo wall</h2>
            {wall.recent.length === 0 ? (
              <div className="flex items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-cream/25 p-8 text-center text-xl text-cream/70">
                <Sparkles size={24} className="sparkle text-gold" aria-hidden="true" /> The first gift to be claimed shows up here.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-5 md:grid-cols-4 xl:grid-cols-6">
                {wall.recent.map((r, i) => (
                  <Polaroid key={`${r.number}-${r.checked_in_at}`} r={r} i={i} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* right: latest, feed, awards */}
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
              {wall.recent.slice(1, 5).map((r) => (
                <li key={`${r.number}-${r.checked_in_at}`} className="flex items-center gap-2 border-b border-cream/15 py-2.5">
                  <Gift size={16} className="text-gold" aria-hidden="true" /> {first(r.name)} {num(r.number)}
                  <span className="ml-auto text-sm tabular-nums text-cream/60">{r.seconds != null ? clock(r.seconds) : ""}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-auto flex flex-col gap-3">
            <h2 className="flex items-center gap-2 font-serif text-3xl font-bold"><AwardIcon size={26} className="text-gold" aria-hidden="true" /> Awards</h2>
            <Award icon={Timer} title="Fastest finder" value={wall.fastest ? `${first(wall.fastest.name)} ${num(wall.fastest.number)} · ${clock(wall.fastest.seconds)}` : "Up for grabs"} />
            <Award icon={QrCode} title="Cards still hidden" value={plural(wall.total - wall.found, "card")} />
            <Award icon={MessageCircle} title="Chattiest Santa" value={wall.most_clues ? `The Santa of ${num(wall.most_clues.hunter_number)} · ${plural(wall.most_clues.count, "clue")}` : "Nobody yet"} />
          </div>
        </section>
      </div>
    </main>
  );
}

const first = (name: string) => name.split(" ")[0];
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A decorated tree: twinkling bulbs, a star that glows brighter as gifts are claimed, and the gifts still waiting under it. */
function BigTree({ progress, gifts, done }: { progress: number; gifts: number; done: boolean }) {
  const bulbs = [
    [200, 118], [178, 150], [224, 158], [150, 200], [250, 196], [200, 214], [130, 262], [184, 270], [236, 262], [276, 252],
    [110, 318], [160, 330], [214, 324], [264, 330], [300, 312], [96, 372], [146, 384], [200, 378], [254, 386], [308, 372],
  ];
  const colors = ["#ff5a6e", "#ffd166", "#7ee0a8", "#8ecbff", "#fff8ec"];
  const shown = Math.min(gifts, 24);
  return (
    <div className="relative flex w-full max-w-[520px] flex-col items-center" aria-label={`Christmas tree. ${gifts} gifts still waiting.`} role="img">
      <svg viewBox="0 0 400 470" className="w-full max-h-[52vh]">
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
      <div className="-mt-10 flex max-w-[460px] flex-wrap items-end justify-center gap-1.5">
        {Array.from({ length: shown }, (_, i) => (
          <Gift key={i} size={i % 3 === 0 ? 34 : 26} strokeWidth={1.6} aria-hidden="true"
            className="bob drop-shadow" style={{ color: ["#ff5a6e", "#ffd166", "#8ecbff", "#fff8ec", "#7ee0a8"][i % 5], animationDelay: `${(i % 7) * 0.3}s` }} />
        ))}
        {gifts > shown && <span className="self-center text-lg font-semibold text-cream/80">+{gifts - shown}</span>}
      </div>
      <p className="mt-2 flex items-center gap-2 text-lg text-cream/80">
        {done ? <><PartyPopper size={20} className="wiggle text-gold" aria-hidden="true" /> Every gift has found its home!</>
          : <><Gift size={20} className="text-gold" aria-hidden="true" /> {plural(gifts, "gift")} waiting under the tree</>}
      </p>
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

function Polaroid({ r, i }: { r: Recent; i: number }) {
  const url = checkinPhotoUrl(r.photo);
  return (
    <figure className="pop flex flex-col gap-1.5 rounded-md bg-cream p-2.5 pb-2 shadow-xl"
      style={{ rotate: `${[-2, 1.5, -1, 2, 1, -2.5][i % 6]}deg`, animationDelay: `${i * 0.08}s`, animationFillMode: "both" }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL
        <img src={url} alt={`${r.name} at the tree`} className="aspect-square w-full rounded object-cover" />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center rounded bg-pine-light text-cream"><Gift size={48} aria-hidden="true" /></div>
      )}
      <figcaption className="text-center font-hand text-2xl leading-none text-sticky-ink">{first(r.name)} · {num(r.number)}</figcaption>
    </figure>
  );
}

function HowStep({ icon: Icon, n, children }: { icon: LucideIcon; n: number; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-[17px] leading-snug">
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pine text-gold">
        <Icon size={20} aria-hidden="true" />
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-berry text-[11px] font-bold text-white">{n}</span>
      </span>
      <span>{children}</span>
    </p>
  );
}

function Award({ icon: Icon, title, value }: { icon: LucideIcon; title: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-cream/5 px-4 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold"><Icon size={20} aria-hidden="true" /></span>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-gold">{title}</p>
        <p className="text-lg">{value}</p>
      </div>
    </div>
  );
}
