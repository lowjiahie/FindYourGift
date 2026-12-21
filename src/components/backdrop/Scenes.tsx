"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import { Gift, Snowflake, Sparkles, Star, TreePine } from "lucide-react";

/** Same "random" numbers on the server and in the browser, so nothing jumps on hydration. */
function rand(i: number, seed = 0) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
}
const r2 = (n: number) => Math.round(n * 100) / 100;
const LIGHTS = ["#ff5a6e", "#ffd166", "#7ee0a8", "#8ecbff", "#fff8ec"];

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/* ---------------- shared bits ---------------- */

function SnowLayer({ count, size, fall, opacity, seed }: { count: number; size: number; fall: number; opacity: number; seed: number }) {
  return (
    <div aria-hidden="true" className="bd-layer">
      {Array.from({ length: count }, (_, i) => {
        const d = r2(fall * (0.8 + rand(i, seed) * 0.5));
        const s = r2(size * (0.6 + rand(i, seed + 1) * 0.8));
        return (
          <span
            key={i}
            className="bd-flake"
            style={{
              left: `${r2(rand(i, seed + 2) * 100)}%`,
              width: `${s}vmin`,
              height: `${s}vmin`,
              opacity: r2(opacity * (0.55 + rand(i, seed + 3) * 0.45)),
              animationDuration: `${d}s, ${r2(3 + rand(i, seed + 4) * 4)}s`,
              animationDelay: `${r2(-rand(i, seed + 5) * d)}s, ${r2(-rand(i, seed + 6) * 4)}s`,
            }}
          />
        );
      })}
    </div>
  );
}

function Stars({ count, seed, maxTop = 60 }: { count: number; seed: number; maxTop?: number }) {
  return (
    <div aria-hidden="true" className="bd-layer">
      {Array.from({ length: count }, (_, i) => {
        const s = r2(1 + rand(i, seed + 2) * 2.2);
        return (
          <span
            key={i}
            className="bd-star"
            style={{
              left: `${r2(rand(i, seed) * 100)}%`,
              top: `${r2(rand(i, seed + 1) * maxTop)}%`,
              width: s,
              height: s,
              animationDuration: `${r2(1.5 + rand(i, seed + 3) * 3)}s`,
              animationDelay: `${r2(-rand(i, seed + 4) * 4)}s`,
            }}
          />
        );
      })}
    </div>
  );
}

/** A three-tier pine as one closed path. */
function pine(x: number, base: number, h: number, w: number) {
  const p = (dx: number, dy: number) => `${r2(x + dx * w)},${r2(base - dy * h)}`;
  return `M${p(0, 1)}L${p(0.3, 0.62)}L${p(0.16, 0.62)}L${p(0.42, 0.3)}L${p(0.26, 0.3)}L${p(0.5, 0)}L${p(-0.5, 0)}L${p(-0.26, 0.3)}L${p(-0.42, 0.3)}L${p(-0.16, 0.62)}L${p(-0.3, 0.62)}Z`;
}

function Forest() {
  const far = Array.from({ length: 44 }, (_, i) => pine(i * 38 + rand(i, 7) * 20, 300, 90 + rand(i, 8) * 90, 50 + rand(i, 9) * 26)).join("");
  const near = Array.from({ length: 19 }, (_, i) => pine(i * 90 + rand(i, 11) * 40 - 20, 362, 150 + rand(i, 12) * 160, 90 + rand(i, 13) * 50)).join("");
  return (
    <svg aria-hidden="true" className="bd-forest" viewBox="0 0 1600 360" preserveAspectRatio="xMidYMax slice">
      <path d={far} fill="#0c3326" />
      <rect x="0" y="296" width="1600" height="70" fill="#0c3326" />
      <path d={near} fill="#03100a" />
      <path d="M0,340 Q400,318 800,336 T1600,330 V360 H0Z" fill="#03100a" />
      <path d="M0,350 Q420,332 820,346 T1600,342 V360 H0Z" fill="#e8f1ec" opacity=".18" />
    </svg>
  );
}

/* ---------------- 1. Aurora Forest ---------------- */

export function AuroraForest() {
  return (
    <div className="bd-scene bd-aurora-bg">
      <Stars count={90} seed={1} />
      <div className="bd-moon" />
      <div className="bd-aurora a1" />
      <div className="bd-aurora a2" />
      <div className="bd-aurora a3" />
      <span className="bd-shooting" />
      <SnowLayer count={60} size={0.5} fall={22} opacity={0.6} seed={20} />
      <Forest />
      <SnowLayer count={28} size={1.2} fall={12} opacity={0.85} seed={40} />
    </div>
  );
}

/* ---------------- 2. Fairy-light Bokeh ---------------- */

function LightString({ d, from, ctrl, to, count, offset }: { d: string; from: number[]; ctrl: number[]; to: number[]; count: number; offset: number }) {
  const at = (t: number, k: 0 | 1) => (1 - t) ** 2 * from[k] + 2 * (1 - t) * t * ctrl[k] + t ** 2 * to[k];
  return (
    <g className="bd-string" style={{ animationDelay: `${-offset * 2}s` }}>
      <path d={d} fill="none" stroke="#04140d" strokeWidth="3" />
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count;
        const c = LIGHTS[(i + offset) % 4];
        return (
          <g key={i} transform={`translate(${r2(at(t, 0))} ${r2(at(t, 1))})`}>
            <rect x="-3.5" y="-2" width="7" height="7" rx="1.5" fill="#1d2b24" />
            <g className="bd-bulb" style={{ animationDelay: `${r2((i % 3) * 0.6 + offset * 0.3)}s` }}>
              <ellipse cy="14" rx="16" ry="18" fill={c} opacity=".35" filter="url(#bd-glow)" />
              <ellipse cy="13" rx="6" ry="9" fill={c} />
              <ellipse cx="-2" cy="10" rx="1.6" ry="3" fill="#fff" opacity=".7" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

export function BokehLights() {
  return (
    <div className="bd-scene bd-bokeh-bg">
      {Array.from({ length: 34 }, (_, i) => {
        const c = LIGHTS[i % LIGHTS.length];
        const crisp = i % 3 === 0;
        const size = r2(6 + rand(i, 3) * 22);
        const o = r2((crisp ? 0.16 : 0.32) + rand(i, 4) * 0.3);
        const style: Vars = {
          left: `${r2(rand(i, 1) * 100 - size / 3)}%`,
          top: `${r2(rand(i, 2) * 100 - size / 3)}%`,
          width: `${size}vmin`,
          height: `${size}vmin`,
          background: crisp
            ? `radial-gradient(circle, ${c}55 0 52%, ${c}cc 60%, transparent 66%)`
            : `radial-gradient(circle, ${c} 0%, ${c}88 30%, transparent 68%)`,
          "--o": o,
          "--dx": `${r2((rand(i, 5) - 0.5) * 12)}vw`,
          "--dy": `${r2(-4 - rand(i, 6) * 10)}vh`,
          animationDuration: `${r2(14 + rand(i, 7) * 16)}s, ${r2(2.5 + rand(i, 8) * 4)}s`,
          animationDelay: `${r2(-rand(i, 9) * 20)}s, ${r2(-rand(i, 10) * 4)}s`,
        };
        return <span key={i} aria-hidden="true" className="bd-orb" style={style} />;
      })}
      <svg aria-hidden="true" className="bd-strings" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMin slice">
        <defs>
          <filter id="bd-glow" x="-1" y="-1" width="3" height="3">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        <LightString d="M-40,10 Q380,250 820,20" from={[-40, 10]} ctrl={[380, 250]} to={[820, 20]} count={15} offset={0} />
        <LightString d="M760,0 Q1220,230 1640,30" from={[760, 0]} ctrl={[1220, 230]} to={[1640, 30]} count={15} offset={1} />
      </svg>
      {Array.from({ length: 22 }, (_, i) => (
        <Sparkles
          key={i}
          aria-hidden="true"
          className="bd-glint"
          size={10 + Math.round(rand(i, 30) * 18)}
          color="#f7d98b"
          style={{ position: "absolute", left: `${r2(rand(i, 31) * 100)}%`, top: `${r2(25 + rand(i, 32) * 75)}%`, animationDelay: `${r2(-rand(i, 33) * 2.6)}s` }}
        />
      ))}
      <SnowLayer count={36} size={0.6} fall={18} opacity={0.5} seed={50} />
    </div>
  );
}

/* ---------------- 3. Gift-hunt Trail ---------------- */

const PERIOD = 16;
const STEP = 0.42;
const STEPS = 28;

type Pt = { x: number; y: number };
type Hunt = {
  /** Keyframes name for the magnifier's path. */
  name: string;
  path: (t: number) => Pt;
  gifts: { t: number; dy: number; c: string }[];
  notes: { t: number; text: string; tilt: number; dx?: number; dy?: number }[];
  noteDy: number;
  /** Treasure-map style: footprints stay until the hunter reaches a red X at the end. */
  map?: boolean;
};

const TRAIL: Hunt = {
  name: "bd-spot-trail",
  path: (t) => ({ x: 6 + 88 * t, y: 68 + 12 * Math.sin(t * Math.PI * 2.2 + 0.5) }),
  gifts: [
    { t: 0.1, dy: -12, c: "#ff5a6e" },
    { t: 0.27, dy: 11, c: "#ffd166" },
    { t: 0.44, dy: -12, c: "#7ee0a8" },
    { t: 0.6, dy: 11, c: "#8ecbff" },
    { t: 0.78, dy: -12, c: "#ff5a6e" },
    { t: 0.96, dy: -9, c: "#ffd166" },
  ],
  notes: [
    { t: 0.2, text: "warm…", tilt: -6 },
    { t: 0.5, text: "warmer!", tilt: 4 },
    { t: 0.72, text: "HOT!!", tilt: -3 },
    { t: 0.95, text: "found it ✦", tilt: 5 },
  ],
  noteDy: -19,
};

/** The trail that walks from the bottom-left corner to the foot of the light tree. */
const TREE_TRAIL: Hunt = {
  name: "bd-spot-tree",
  path: (t) => ({ x: 4 + 62 * t, y: 86 - 9 * t * t + 4 * Math.sin(t * Math.PI * 2) }),
  gifts: [
    { t: 0.1, dy: -9, c: "#ff5a6e" },
    { t: 0.3, dy: -10, c: "#ffd166" },
    { t: 0.5, dy: 7, c: "#7ee0a8" },
    { t: 0.7, dy: 8, c: "#8ecbff" },
  ],
  notes: [],
  noteDy: 0,
  map: true,
};

function spotKeyframes({ name, path, map }: Hunt) {
  let s = `@keyframes ${name}{`;
  for (let k = 0; k < STEPS; k++) {
    const p = path(k / (STEPS - 1));
    s += `${r2(((k * STEP) / PERIOD) * 100)}%{--sx:${r2(p.x)}%;--sy:${r2(p.y)}%}`;
  }
  const a = path(0);
  const b = path(1);
  s += `86%{--sx:${r2(b.x)}%;--sy:${r2(b.y)}%}88%,100%{--sx:${r2(a.x)}%;--sy:${r2(a.y)}%}}`;
  if (!map) return s;
  // Treasure-map trail: each footprint appears as the magnifier passes and stays until the X is drawn.
  for (let k = 0; k < STEPS; k++) {
    const at = r2(((k * STEP) / PERIOD) * 100);
    s += `@keyframes ${name}-fp${k}{0%,${at}%{opacity:0;scale:.4}${r2(at + 1.2)}%{opacity:.85;scale:1}84%{opacity:.7;scale:1}92%,100%{opacity:0;scale:1}}`;
  }
  return s;
}
const huntAnimation = (h: Hunt): CSSProperties => ({ animation: `bd-scene-in 1.2s ease-out both, ${h.name} ${PERIOD}s linear infinite` });
const delayAt = (t: number) => `${r2(t * (STEPS - 1) * STEP)}s`;

function Gifts({ hunt, lit }: { hunt: Hunt; lit: boolean }) {
  return hunt.gifts.map((g, i) => {
    const p = hunt.path(g.t);
    return (
      <Gift
        key={i}
        aria-hidden="true"
        className="bd-gift"
        size="7vmin"
        strokeWidth={lit ? 1.8 : 1.3}
        color={lit ? g.c : "#fff8ec"}
        style={{
          left: `${r2(p.x)}%`,
          top: `${r2(p.y + g.dy)}%`,
          opacity: lit ? 1 : 0.13,
          filter: lit ? `drop-shadow(0 0 14px ${g.c})` : undefined,
          rotate: `${(i % 2 ? 1 : -1) * 8}deg`,
        }}
      />
    );
  });
}

function FloatingIcons({ count, maxTop }: { count: number; maxTop: number }) {
  const icons = [Star, Snowflake, TreePine, Sparkles];
  return Array.from({ length: count }, (_, i) => {
    const Icon = icons[i % icons.length];
    return (
      <Icon
        key={i}
        aria-hidden="true"
        className="bd-bob"
        size={`${r2(2.5 + rand(i, 60) * 3)}vmin`}
        color="#e2b75a"
        style={{
          position: "absolute",
          left: `${r2(rand(i, 61) * 96)}%`,
          top: `${r2(rand(i, 62) * maxTop)}%`,
          opacity: r2(0.1 + rand(i, 63) * 0.12),
          animationDelay: `${r2(-rand(i, 64) * 5)}s`,
        }}
      />
    );
  });
}

/** A spot just past the last footprint, so the X and its ring sit beyond the trail instead of on it. */
function pastEnd({ path }: Hunt): Pt {
  const b = path(1);
  const a = path(0.98);
  const ang = Math.atan2((b.y - a.y) * 9, (b.x - a.x) * 16);
  const gap = 85; // px on a 1600×900 screen
  return { x: b.x + (Math.cos(ang) * gap) / 16, y: b.y + (Math.sin(ang) * gap) / 9 };
}

/** A red X (and a scribbled ring) drawn where the trail ends, like on an old treasure map. */
function TreasureX({ at }: { at: Pt }) {
  return (
    <div aria-hidden="true" className="bd-map-fade">
      <svg className="bd-x" viewBox="-60 -45 120 90" style={{ left: `${r2(at.x)}%`, top: `${r2(at.y)}%` }}>
        <path className="bd-x-ring" pathLength={1} d="M-50,-4 C-48,-36 42,-38 50,-6 C56,22 -32,36 -48,10 C-52,0 -42,-16 -30,-22" />
        <path className="bd-x-a" pathLength={1} d="M-22,-18 Q0,2 22,18" />
        <path className="bd-x-b" pathLength={1} d="M21,-19 Q2,-2 -21,19" />
      </svg>
    </div>
  );
}

/* Santa's sleigh: original drawing, flies across the sky now and then.
   Shaded with gradients and drawn in layers (far legs, antler and runner behind; near ones in front)
   so it reads as a 3/4 view with volume. */
function SleighDefs() {
  return (
    <defs>
      <radialGradient id="bd-fur" cx=".4" cy=".28" r=".85">
        <stop offset="0" stopColor="#c99460" />
        <stop offset=".5" stopColor="#8a5a2b" />
        <stop offset="1" stopColor="#3f2410" />
      </radialGradient>
      <linearGradient id="bd-belly" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f0dcb8" />
        <stop offset="1" stopColor="#a87e50" />
      </linearGradient>
      <linearGradient id="bd-leg" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#5a3818" />
        <stop offset=".5" stopColor="#9a6a3a" />
        <stop offset="1" stopColor="#5a3818" />
      </linearGradient>
      <linearGradient id="bd-antler" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#b58c5e" />
        <stop offset="1" stopColor="#fbe7c4" />
      </linearGradient>
      <linearGradient id="bd-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff3c4" />
        <stop offset=".45" stopColor="#e2b75a" />
        <stop offset="1" stopColor="#8a6420" />
      </linearGradient>
      <radialGradient id="bd-gold-ball" cx=".35" cy=".3" r=".75">
        <stop offset="0" stopColor="#fffbe6" />
        <stop offset=".4" stopColor="#f2c35b" />
        <stop offset="1" stopColor="#7a5418" />
      </radialGradient>
      <linearGradient id="bd-red" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ff5a6a" />
        <stop offset=".35" stopColor="#d01530" />
        <stop offset="1" stopColor="#5e0612" />
      </linearGradient>
      <radialGradient id="bd-red-round" cx=".38" cy=".3" r=".8">
        <stop offset="0" stopColor="#ff6b79" />
        <stop offset=".5" stopColor="#c8102e" />
        <stop offset="1" stopColor="#560510" />
      </radialGradient>
      <radialGradient id="bd-white" cx=".4" cy=".3" r=".85">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset=".6" stopColor="#efe8dc" />
        <stop offset="1" stopColor="#a9a093" />
      </radialGradient>
      <radialGradient id="bd-skin" cx=".4" cy=".35" r=".75">
        <stop offset="0" stopColor="#ffe4cf" />
        <stop offset=".55" stopColor="#f2c09a" />
        <stop offset="1" stopColor="#c0825e" />
      </radialGradient>
      <radialGradient id="bd-sack" cx=".35" cy=".28" r=".85">
        <stop offset="0" stopColor="#b9834b" />
        <stop offset=".55" stopColor="#7a4f2a" />
        <stop offset="1" stopColor="#36210d" />
      </radialGradient>
      <radialGradient id="bd-nose" cx=".35" cy=".3" r=".8">
        <stop offset="0" stopColor="#ffd0d4" />
        <stop offset=".35" stopColor="#ff3b4e" />
        <stop offset="1" stopColor="#8a0616" />
      </radialGradient>
    </defs>
  );
}

/** A present seen from above-front: front face, lit top face, shaded side face, ribbon. */
function Box({ x, y, w, h, d, front, top, side }: { x: number; y: number; w: number; h: number; d: number; front: string; top: string; side: string }) {
  const dy = d * 0.6;
  return (
    <g>
      <path d={`M${x},${y} L${x + d},${y - dy} L${x + w + d},${y - dy} L${x + w},${y}Z`} fill={top} />
      <path d={`M${x + w},${y} L${x + w + d},${y - dy} L${x + w + d},${y + h - dy} L${x + w},${y + h}Z`} fill={side} />
      <rect x={x} y={y} width={w} height={h} fill={front} />
      <path d={`M${x + w / 2},${y} V${y + h} M${x + w / 2},${y} L${x + w / 2 + d},${y - dy} M${x + d / 2},${y - dy / 2} L${x + w + d / 2},${y - dy / 2}`} stroke="#c8102e" strokeWidth="1.8" fill="none" />
      <path d={`M${x + w / 2 + d / 2},${y - dy / 2} c-5,-6 -8,-2 0,0 c5,-6 8,-2 0,0`} stroke="#ff5a6a" strokeWidth="1.6" fill="none" />
    </g>
  );
}

function Reindeer({ x, y, nose, delay }: { x: number; y: number; nose?: boolean; delay: number }) {
  const legs = (g: "a" | "b", xs: number[], far: boolean) => (
    <g className={`bd-leg-${g}`} style={{ animationDelay: `${delay}s` }}>
      {xs.map((lx) => (
        <g key={lx}>
          <path d={`M${lx},4 L${lx + 2},15 L${lx},23`} stroke={far ? "#3a2210" : "url(#bd-leg)"} strokeWidth={far ? 3.2 : 3.8} strokeLinecap="round" fill="none" />
          <ellipse cx={lx} cy={24} rx="2.4" ry="1.6" fill="#1b120a" />
        </g>
      ))}
    </g>
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* far side: legs and antler sit behind the body, darker */}
      {legs("b", [-11, 19], true)}
      <path d="M33,-31 C37,-40 36,-46 33,-52 M35,-43 l6,-4 M35,-36 l6,-1" stroke="#8a6a44" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M-23,-5 c-5,-6 -9,-4 -8,1 c2,3 5,3 8,1Z" fill="#efe2cc" />
      <path d="M-24,-1 C-26,-11 -12,-13 0,-12 C13,-13 23,-9 24,0 C23,9 10,10 0,9 C-12,10 -22,8 -24,-1Z" fill="url(#bd-fur)" />
      <path d="M-17,3 C-8,9 8,9 17,3 C10,8 -10,8 -17,3Z" fill="url(#bd-belly)" />
      <path d="M-19,-9 C-8,-13 8,-13 19,-7" stroke="#f3c890" strokeOpacity=".55" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {legs("a", [-16, 14], false)}
      <path d="M11,-8 C14,-18 19,-25 25,-31 L33,-24 C27,-18 23,-10 21,-3Z" fill="url(#bd-fur)" />
      <path d="M22,-26 C25,-22 26,-16 22,-6" stroke="#f0dcb8" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="33" cy="-27" rx="10" ry="6.5" transform="rotate(14 33 -27)" fill="url(#bd-fur)" />
      <ellipse cx="39" cy="-23.5" rx="5" ry="3.6" transform="rotate(14 39 -23.5)" fill="#c49a6c" />
      <path d="M26,-31 C21,-36 18,-35 19,-32 C21,-30 24,-30 26,-31Z" fill="#6e4422" />
      <circle cx="32" cy="-29.5" r="1.6" fill="#1b120a" />
      <circle cx="32.5" cy="-30.1" r=".55" fill="#fff" />
      <path d="M29,-32 C27,-41 22,-46 17,-50 M24,-42 l-8,-1 M21,-46 l-2,-6 M30,-33 C33,-42 32,-48 29,-53 M31,-44 l6,-4" stroke="url(#bd-antler)" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <circle cx="43.5" cy="-22" r={nose ? 3.4 : 2.6} fill={nose ? "url(#bd-nose)" : "#2a1a0e"} />
      <circle cx="42.6" cy="-23" r=".9" fill="#fff" opacity=".8" />
      <path d="M9,-11 C13,-4 18,-4 22,-9" stroke="url(#bd-red)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="15.5" cy="-4" r="2.8" fill="url(#bd-gold-ball)" />
    </g>
  );
}

function SantaSleigh() {
  return (
    <div aria-hidden="true" className="bd-sleigh-fly">
      <svg className="bd-sleigh-bob" viewBox="-110 -80 480 130">
        <SleighDefs />
        {Array.from({ length: 12 }, (_, i) => (
          <circle
            key={i}
            className="bd-glint"
            cx={-16 - i * 8}
            cy={10 + Math.sin(i * 0.9) * 6}
            r={r2(2.6 - i * 0.15)}
            fill={i % 3 ? "#ffd166" : "#fff8ec"}
            style={{ animationDelay: `${r2(i * 0.12)}s`, opacity: r2(1 - i / 13) }}
          />
        ))}
        {/* far rein and far runner, behind everything */}
        <path d="M96,-22 C150,-14 190,-12 224,-16 C250,-18 272,-16 296,-20" stroke="#8a6420" strokeWidth="1.3" fill="none" />
        <path d="M-2,24 H120 C132,24 136,16 131,8" transform="translate(9 -7)" stroke="#7a5a1e" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M22,14 v10 M104,14 v10" transform="translate(9 -7)" stroke="#6a4c18" strokeWidth="2.6" />
        <Reindeer x={190} y={2} delay={0} />
        <Reindeer x={262} y={-4} delay={0.15} />
        <Reindeer x={334} y={-10} delay={0.3} nose />
        {/* the open top of the sleigh: dark inside, far rim lit */}
        <path d="M2,-20 C16,-27 104,-26 122,-17 L114,-12 L40,-12 C20,-12 8,-14 2,-20Z" fill="#3a040c" />
        <path d="M6,-21 C24,-27 100,-27 121,-18" stroke="url(#bd-gold)" strokeWidth="2" fill="none" />
        {/* sack of presents */}
        <path d="M2,-12 C-8,-42 12,-55 27,-53 C44,-51 49,-31 40,-12Z" fill="url(#bd-sack)" />
        <path d="M12,-46 C18,-50 26,-50 30,-47" stroke="#d9a86c" strokeOpacity=".5" strokeWidth="2" fill="none" strokeLinecap="round" />
        <Box x={8} y={-58} w={13} h={12} d={6} front="#4fbf86" top="#a8f0c8" side="#2a7a52" />
        <Box x={24} y={-62} w={12} h={14} d={6} front="#f2c35b" top="#fff0b8" side="#a87e24" />
        {/* Santa */}
        <path d="M53,-12 C49,-36 59,-45 72,-45 C87,-45 94,-32 89,-12Z" fill="url(#bd-red-round)" />
        <path d="M70,-44 C69,-32 70,-20 71,-12" stroke="url(#bd-white)" strokeWidth="5" fill="none" />
        <path d="M56,-25 C66,-23 80,-23 89,-25" stroke="#1f1a14" strokeWidth="4.5" fill="none" />
        <rect x="68" y="-28.5" width="7" height="7" rx="1" fill="none" stroke="url(#bd-gold)" strokeWidth="2" />
        <path d="M80,-36 C90,-34 97,-28 103,-21" stroke="url(#bd-red)" strokeWidth="8" strokeLinecap="round" fill="none" />
        <circle cx="104" cy="-20" r="4.4" fill="#1f1a14" />
        <circle cx="102.8" cy="-21.4" r="1.3" fill="#5a5048" />
        <circle cx="74" cy="-52" r="9.5" fill="url(#bd-skin)" />
        <path d="M64,-52 C62,-36 86,-33 85,-50 C80,-45 70,-45 64,-52Z" fill="url(#bd-white)" />
        <path d="M70,-47 C73,-49 77,-49 80,-47 C77,-45 73,-45 70,-47Z" fill="#fff" />
        <circle cx="77.5" cy="-54.5" r="1.4" fill="#1f1a14" />
        <circle cx="82" cy="-50" r="2.4" fill="#f08a7a" opacity=".85" />
        <path d="M64,-58 C66,-71 75,-75 88,-68 C81,-70 73,-66 71,-58Z" fill="url(#bd-red-round)" />
        <rect x="62" y="-61" width="25" height="6" rx="3" fill="url(#bd-white)" />
        <circle cx="89" cy="-68" r="4.4" fill="url(#bd-white)" />
        {/* near side of the sleigh, in front of Santa's legs */}
        <path d="M-6,-14 C-8,-31 3,-33 7,-23 C11,-15 21,-12 40,-12 L114,-12 C122,-12 124,-4 120,4 C114,16 104,21 89,21 L10,21 C0,21 -6,9 -6,-14Z" fill="url(#bd-red)" />
        <path d="M-2,-20 C-1,-28 4,-28 6,-22 C10,-14 22,-11 40,-11 L112,-11" stroke="#ffffff" strokeOpacity=".35" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M-6,-14 C-8,-31 3,-33 7,-23 C11,-15 21,-12 40,-12 L114,-12" stroke="url(#bd-gold)" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <path d="M18,6 C30,-4 44,10 56,2 C68,-6 80,12 94,2" stroke="url(#bd-gold)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <circle cx="56" cy="2" r="3.2" fill="url(#bd-gold-ball)" />
        <path d="M6,18 C30,21 80,21 104,16" stroke="#000" strokeOpacity=".25" strokeWidth="3" fill="none" />
        {/* near rein and runner */}
        <path d="M101,-20 C150,-6 190,-2 226,-6 C252,-8 272,-6 294,-10" stroke="url(#bd-gold)" strokeWidth="1.8" fill="none" />
        <path d="M14,21 v10 M96,21 v10" stroke="#a87e24" strokeWidth="3.2" />
        <path d="M-14,31 H114 C129,31 133,22 126,13" stroke="url(#bd-gold)" strokeWidth="4.2" fill="none" strokeLinecap="round" />
        <path d="M-12,30 H112" stroke="#fff6d0" strokeOpacity=".7" strokeWidth="1" />
      </svg>
    </div>
  );
}

/** Footprints, clue notes and the magnifier that lights up the gifts it passes. */
function HuntTrail({ hunt }: { hunt: Hunt }) {
  return (
    <>
      <style>{spotKeyframes(hunt)}</style>
      <Gifts hunt={hunt} lit={false} />
      {Array.from({ length: STEPS }, (_, k) => {
        const t = k / (STEPS - 1);
        const p = hunt.path(t);
        const q = hunt.path(t + 0.01);
        const a = Math.atan2((q.y - p.y) * 9, (q.x - p.x) * 16);
        const side = k % 2 ? 1 : -1;
        return (
          <svg
            key={k}
            aria-hidden="true"
            className="bd-step"
            viewBox="0 0 20 34"
            style={{
              left: `${r2(p.x - (side * Math.sin(a) * 14) / 16)}%`,
              top: `${r2(p.y + (side * Math.cos(a) * 14) / 9)}%`,
              rotate: `${r2((a * 180) / Math.PI + 90)}deg`,
              ...(hunt.map ? { animation: `${hunt.name}-fp${k} ${PERIOD}s linear infinite` } : { animationDelay: `${r2(k * STEP)}s` }),
            }}
          >
            <ellipse cx="10" cy="10" rx="6.5" ry="9" fill="#fff8ec" />
            <ellipse cx="10" cy="27" rx="5" ry="5" fill="#fff8ec" />
          </svg>
        );
      })}
      {hunt.map && <TreasureX at={pastEnd(hunt)} />}
      {hunt.notes.map((n) => {
        const p = hunt.path(n.t);
        return (
          <span key={n.text} aria-hidden="true" className="bd-note" style={{ left: `${r2(p.x + (n.dx ?? 0))}%`, top: `${r2(p.y + hunt.noteDy + (n.dy ?? 0))}%`, rotate: `${n.tilt}deg`, animationDelay: delayAt(n.t) }}>
            {n.text}
          </span>
        );
      })}
      <div aria-hidden="true" className="bd-reveal-wrap">
        <div className="bd-reveal">
          <Gifts hunt={hunt} lit />
        </div>
        <div className="bd-lens" />
      </div>
    </>
  );
}

export function GiftTrail() {
  return (
    <div className="bd-scene bd-hunt" style={huntAnimation(TRAIL)}>
      <div aria-hidden="true" className="bd-paper" />
      <FloatingIcons count={16} maxTop={50} />
      <HuntTrail hunt={TRAIL} />
      <div aria-hidden="true" className="bd-vignette" />
    </div>
  );
}

/* ---------------- 4. Golden Light Tree ---------------- */

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

type TreeLayout = (w: number, h: number) => { cx: number; top: number; H: number };
const centreTree: TreeLayout = (w, h) => ({ cx: w / 2, top: h * 0.1, H: h * 0.54 });
/** Wide screens: tree on the right, leaving the left for the title. Tall screens: tree in the middle. */
const sideTree: TreeLayout = (w, h) => (w > h * 1.1 ? { cx: w * 0.68, top: h * 0.13, H: h * 0.58 } : { cx: w / 2, top: h * 0.33, H: h * 0.42 });

/**
 * Draws a turning spiral of lights on the canvas. With `celebrate`, the tree flares up
 * each time the hunt trail reaches its foot (same 16 s loop as the trail).
 */
function useLightTree(ref: RefObject<HTMLCanvasElement | null>, layout: TreeLayout, celebrate = false) {
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();

    const sprites = new Map<string, HTMLCanvasElement>();
    const sprite = (c: string) => {
      let s = sprites.get(c);
      if (s) return s;
      s = document.createElement("canvas");
      s.width = s.height = 64;
      const g = s.getContext("2d")!;
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.16, hexA(c, 1));
      grad.addColorStop(0.4, hexA(c, 0.35));
      grad.addColorStop(1, hexA(c, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      sprites.set(c, s);
      return s;
    };

    const helices = [
      { n: 120, turns: 7, off: 0, size: 26, colors: ["#ffd166", "#f7d98b"] },
      { n: 120, turns: 7, off: Math.PI, size: 22, colors: ["#ff5a6e", "#fff8ec", "#7ee0a8"] },
      { n: 220, turns: 11, off: Math.PI / 2, size: 9, colors: ["#fff8ec"] },
    ];
    const dust = Array.from({ length: 80 }, (_, i) => ({ r: rand(i, 70), y: rand(i, 71), v: 0.03 + rand(i, 72) * 0.05, ph: rand(i, 73) * 6.28, s: 4 + rand(i, 74) * 8 }));
    const burstColors = ["#ffd166", "#ff5a6e", "#7ee0a8", "#8ecbff", "#fff8ec"];

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const time = now / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const { cx, top, H } = layout(w, h);
      const R = Math.min(H * 0.44, w * 0.32);
      const spin = time * 0.35;
      const k = Math.min(w, h) / 900;
      // 0 → 1 → 0 while the hunter arrives at the tree.
      const phase = (((now - start) / 1000) % PERIOD) / PERIOD;
      const flare = celebrate && !still && phase > 0.68 && phase < 0.88 ? (phase - 0.68) / 0.2 : -1;
      const boost = flare >= 0 ? Math.sin(flare * Math.PI) : 0;

      ctx.save();
      ctx.translate(cx, top + H + 6);
      ctx.scale(1, 0.2);
      const floor = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.7);
      floor.addColorStop(0, `rgba(242,195,91,${0.3 + boost * 0.25})`);
      floor.addColorStop(0.5, "rgba(242,195,91,0.1)");
      floor.addColorStop(1, "rgba(242,195,91,0)");
      ctx.fillStyle = floor;
      ctx.fillRect(-R * 1.7, -R * 1.7, R * 3.4, R * 3.4);
      ctx.restore();

      ctx.globalCompositeOperation = "lighter";
      for (const hx of helices) {
        for (let i = 0; i < hx.n; i++) {
          const t = i / hx.n;
          const th = t * hx.turns * Math.PI * 2 + spin + hx.off;
          const r = R * (0.05 + t * 0.95);
          const z = Math.cos(th);
          const depth = (z + 1) / 2;
          const x = cx + r * Math.sin(th);
          const y = top + t * H + z * r * 0.14;
          const size = hx.size * k * (0.5 + 0.7 * depth) * (1 + boost * 0.3);
          ctx.globalAlpha = Math.min(1, (0.18 + 0.82 * depth) * (0.65 + 0.35 * Math.sin(time * 2.4 + i * 1.7)) * (1 + boost * 0.6));
          ctx.drawImage(sprite(hx.colors[i % hx.colors.length]), x - size / 2, y - size / 2, size, size);
        }
      }

      for (const p of dust) {
        if (!still) p.y -= p.v * dt * (1 + boost * 3);
        if (p.y < 0) p.y += 1;
        const y = top + H * 1.1 - p.y * H * 1.25;
        const x = cx + (p.r - 0.5) * R * 2.6 + Math.sin(time * 0.8 + p.ph) * 14 * k;
        ctx.globalAlpha = Math.sin(p.y * Math.PI) * 0.7;
        const size = p.s * k;
        ctx.drawImage(sprite("#ffd166"), x - size / 2, y - size / 2, size, size);
      }

      const sy = top - 14 * k;
      // firework ring from the star when the gift is found
      if (flare >= 0) {
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          const dist = flare * 170 * k;
          const size = 18 * k * (1 - flare * 0.5);
          ctx.globalAlpha = 1 - flare;
          ctx.drawImage(sprite(burstColors[i % burstColors.length]), cx + Math.cos(a) * dist - size / 2, sy + Math.sin(a) * dist - size / 2, size, size);
        }
      }

      const pulse = (1 + 0.08 * Math.sin(time * 2.6)) * (1 + boost * 0.35);
      ctx.globalAlpha = 0.9;
      const halo = 150 * k * pulse * (1 + boost);
      ctx.drawImage(sprite("#f2c35b"), cx - halo / 2, sy - halo / 2, halo, halo);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffe9a8";
      ctx.beginPath();
      const outer = 26 * k * pulse;
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? outer * 0.42 : outer;
        ctx.lineTo(cx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();

      if (!still) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [ref, layout, celebrate]);
}

export function GoldenTree() {
  const ref = useRef<HTMLCanvasElement>(null);
  useLightTree(ref, centreTree);
  return (
    <div className="bd-scene bd-tree-bg">
      <Stars count={50} seed={80} maxTop={100} />
      <canvas ref={ref} aria-hidden="true" className="bd-canvas" />
      <SnowLayer count={44} size={0.7} fall={18} opacity={0.6} seed={90} />
    </div>
  );
}

/* ---------------- 3 + 4. Gift Hunt to the Tree ---------------- */

/** The hunter follows the footprints to the light tree; it bursts when the gift is found. */
export function TreeHunt() {
  const ref = useRef<HTMLCanvasElement>(null);
  useLightTree(ref, sideTree, true);
  return (
    <div className="bd-scene bd-treehunt-bg" style={huntAnimation(TREE_TRAIL)}>
      <div aria-hidden="true" className="bd-paper bd-paper-soft" />
      <Stars count={60} seed={100} maxTop={70} />
      <FloatingIcons count={10} maxTop={14} />
      <canvas ref={ref} aria-hidden="true" className="bd-canvas" />
      <SantaSleigh />
      <HuntTrail hunt={TREE_TRAIL} />
      <SnowLayer count={40} size={0.7} fall={18} opacity={0.55} seed={110} />
      <div aria-hidden="true" className="bd-vignette" />
    </div>
  );
}
