"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Maximize, Minimize, Presentation } from "lucide-react";
import { useNow } from "@/lib/useGame";
import { num } from "@/lib/format";
import { stepsDone } from "@/lib/steps";
import { DemoContext, type DemoData, type DemoMsg } from "@/lib/demo";
import type { EventInfo, HunterJob, MyState, SantaJob, Tab, WallData } from "@/lib/types";
import { Icon, Snow } from "@/components/ui";
import { Lights } from "@/components/Festive";
import { HomeTab } from "@/components/play/HomeTab";
import { FoundSheet, GiftTab } from "@/components/play/GiftTab";
import { HideTab } from "@/components/play/HideTab";
import { TreeTab } from "@/components/play/TreeTab";
import { DrawReveal } from "@/components/play/DrawReveal";
import { PartyPlan } from "./PartyPlan";

/* ------------------------------------------------------------------ made-up data */

const ME = 7;
const FOR = 12;
const MIN = 60_000;

const myClues = {
  note: "Where the beans live and the mornings begin… look up high where the red ones sit.",
  hint2: "It's near something that hums and drips.",
  hint3: "Top shelf, behind the red mugs.",
};
const santasClues = {
  note: "I wait where paper piles grow tall, beside the thing that copies all.",
  hint2: "Listen for the beep-beep-whirr.",
  hint3: "Behind the printer, on the left side.",
};

const santa0: SantaJob = {
  thread_id: "demo-santa", recipient_number: FOR, recipient_wish: "Anything chocolate! Or a little desk plant.",
  tag_code: "HOLLY-428", private_code: "KX7P2", tasks: [], note: null, hint2: null, hint3: null,
  has_spot_photo: false, hidden_at: null, hunter_level: 1, found_at: null, checked_in_at: null, thanks: null, last_in: null,
};
const hunter0: HunterJob = {
  thread_id: "demo-hunter", level: 1, note: null, hint2: null, hint3: null, has_photo_hint: false, santa_ready: false,
  found_at: null, private_code: null, checked_in_at: null, thanks: null, last_in: null,
};

function at(ms: number) {
  return new Date(ms).toISOString();
}

const demoData: DemoData = {
  photo: "/demo/spot.svg",
  wishes: [
    "Something cozy for winter: warm socks or a big mug",
    "Anything chocolate! Or a little desk plant.",
    "A good mystery novel",
    "Snacks, any snacks",
    "A puzzle or a board game",
    "Hand cream that smells nice",
    "Cute stationery",
    "Surprise me!",
  ].map((wish, i) => ({ id: `demo-${i}`, wish, mine: i === 0 })),
  messages: {
    "demo-hunter": [
      { id: 1, role: "system", body: "The hunt has started. Good luck!", created_at: "" },
      { id: 2, role: "hunter", body: "Is it near the pantry?", created_at: "" },
      { id: 3, role: "santa", body: "❄️ Brrr. Ice cold. Turn around.", created_at: "" },
      { id: 4, role: "hunter", body: "Is it near the printer?", created_at: "" },
      { id: 5, role: "santa", body: "🔥 Hot! You are burning up.", created_at: "" },
    ] satisfies DemoMsg[],
    "demo-santa": [
      { id: 1, role: "system", body: "The hunt has started. Good luck!", created_at: "" },
      { id: 2, role: "hunter", body: "Is it in a meeting room?", created_at: "" },
      { id: 3, role: "santa", body: "❄️ Brrr. Ice cold. Turn around.", created_at: "" },
      { id: 4, role: "hunter", body: "Somewhere with coffee?", created_at: "" },
      { id: 5, role: "santa", body: "☀️ Warm… keep going.", created_at: "" },
    ] satisfies DemoMsg[],
  },
};

/* ------------------------------------------------------------------ the script */

type Step = {
  chapter: string;
  title: string;
  /** A function when the text depends on the event's settings. */
  lines: string[] | ((ev: EventInfo) => string[]);
  tab: Tab;
  overlay?: "draw" | "scan";
  /** Where to scroll the phone to: a CSS selector, or "bottom". */
  scroll?: string;
  /** The player's state; `t0` is when this step was opened. */
  state: (ev: EventInfo, t0: number) => MyState;
};

function st(ev: EventInfo, phase: EventInfo["phase"], o: {
  wish?: string | null; santa?: Partial<SantaJob>; hunter?: Partial<HunterJob>; huntStart?: number;
} = {}): MyState {
  return {
    invited: true, is_admin: false,
    event: { ...ev, phase, hunt_started_at: o.huntStart ? at(o.huntStart) : null },
    me: { name: "Alex Demo", number: ME, wish: o.wish === undefined ? demoData.wishes[0].wish : o.wish, draw_seen: true },
    santa: { ...santa0, ...o.santa },
    hunter: { ...hunter0, ...o.hunter },
  };
}

const allTasks = ["bought", "labeled", "printed", "at_tree"];
const cluesDone = (t0: number): Partial<SantaJob> => ({ ...myClues, has_spot_photo: true, hidden_at: at(t0 - 60 * MIN), tasks: allTasks });
/** When the hints open, in minutes from the start of the hunt. */
const hintTimes = (ev: EventInfo) => ({ h2: ev.hint2_after_min ?? 15, h3: ev.hint3_after_min ?? 30 });
/** The script is timed for hints at 15 and 30 min; this moves a minute onto the event's own schedule. */
const onSchedule = (ev: EventInfo, minute: number) => {
  const { h2, h3 } = hintTimes(ev);
  return minute <= 15 ? (minute / 15) * h2 : h2 + ((minute - 15) / 15) * (h3 - h2);
};
const hunting = (ev: EventInfo, t0: number, minute: number, level: number) => ({
  huntStart: t0 - onSchedule(ev, minute) * MIN,
  hunter: { ...santasClues, level, santa_ready: true },
  santa: { ...cluesDone(t0), hunter_level: level },
});

const STEPS: Step[] = [
  {
    chapter: "After the draw", title: "The draw", tab: "home", overlay: "draw",
    lines: [`The host runs the draw. Every phone shows two numbers.`, `You are ${num(ME)}: later you hunt for the QR card marked ${num(ME)}.`, `You buy for ${num(FOR)}: just a number, never a name.`],
    state: (ev) => st(ev, "hiding", { wish: null }),
  },
  {
    chapter: "After the draw", title: "Home tells you what's next", tab: "home",
    lines: ["“Next up” always shows the one thing to do now.", "The checklist ticks itself as you go.", "Your two numbers stay at the top. Tap the eye to blur them."],
    state: (ev) => st(ev, "hiding", { wish: null }),
  },
  {
    chapter: "After the draw", title: "Write your wish", tab: "home", scroll: "#my-wish",
    lines: ["Your Santa reads it next to your number.", "Everyone else sees it on the wish tree, with no name."],
    state: (ev) => st(ev, "hiding"),
  },
  {
    chapter: "Before the party", title: `Your Santa job for ${num(FOR)}`, tab: "hide",
    lines: [`Read what ${num(FOR)} wishes for, then buy the gift.`, `Collect the public QR card marked ${num(FOR)} from the host.`, `Write your private code ${santa0.private_code} on a sticker and stick it on the gift.`],
    state: (ev) => st(ev, "hiding", { santa: { tasks: ["bought"] } }),
  },
  {
    chapter: "Before the party", title: "Write the clues", tab: "hide", scroll: "#note",
    lines: ["A riddle: it opens the second the hunt starts.", "Two backup hints: they unlock on a timer.", "Save a draft any time."],
    state: (ev) => st(ev, "hiding", { santa: { ...myClues, tasks: ["bought", "labeled", "printed"] } }),
  },
  {
    chapter: "Before the party", title: "Hide the card, snap the spot", tab: "hide", scroll: "bottom",
    lines: ["Hide the QR card in the allowed area.", "Take a photo of the spot: it's the last-resort hint.", "Tap “Card is hidden · submit”."],
    state: (ev) => st(ev, "hiding", { santa: { ...myClues, has_spot_photo: true, tasks: ["bought", "labeled", "printed"] } }),
  },
  {
    chapter: "Before the party", title: "Gift under the tree, all set", tab: "home",
    lines: ["Put the gift under the Christmas tree, sticker facing out.", "Tick it on the checklist.", "Clues stay sealed until the hunt."],
    state: (ev, t0) => st(ev, "hiding", { santa: cluesDone(t0), hunter: { santa_ready: true } }),
  },
  {
    chapter: "Party day: the hunt", title: "The hunt starts", tab: "gift",
    lines: (ev) => ["The host starts the hunt. Every riddle opens at the same moment.", `Read yours and go look for the card marked ${num(ME)}.`, `💡\u00a0Hint 2 opens at ${hintTimes(ev).h2} min, hint 3 at ${hintTimes(ev).h3} min. Both count from the start of the hunt.`],
    state: (ev, t0) => st(ev, "hunting", hunting(ev, t0, 3, 1)),
  },
  {
    chapter: "Party day: the hunt", title: "Hints unlock, chat helps", tab: "gift", scroll: "section[aria-label^='Chat with']",
    lines: ["More hints open as time goes on.", "Stuck? Ask your Santa yes / no questions.", "Nobody sees a name: just “Secret Santa” and “Hunter”."],
    state: (ev, t0) => st(ev, "hunting", hunting(ev, t0, 17, 2)),
  },
  {
    chapter: "Party day: the hunt", title: `Meanwhile, help ${num(FOR)}`, tab: "hide", scroll: "section[aria-label^='Hunter']",
    lines: [`You're a Santa too: watch ${num(FOR)} search.`, "They ask, you tap: 🔥\u00a0Hot = very close, ☀️\u00a0Warm = right direction, ❄️\u00a0Cold = wrong way.", `Rescue shows ${num(FOR)} your photo of the spot.`],
    state: (ev, t0) => st(ev, "hunting", hunting(ev, t0, 17, 2)),
  },
  {
    chapter: "Party day: the hunt", title: "Found a card? Scan it", tab: "gift", overlay: "scan",
    lines: [`Card marked ${num(ME)}? Scan it in the app, or type the code under the QR.`, "Scan inside the app, not with the camera app.", "Not yours? Put it back exactly where it was."],
    state: (ev, t0) => st(ev, "hunting", hunting(ev, t0, 19, 2)),
  },
  {
    chapter: "Party day: the hunt", title: "Your private code", tab: "gift",
    lines: ["The app shows your private code.", "Your gift under the tree carries the same code on a sticker."],
    state: (ev, t0) => {
      const s = hunting(ev, t0, 20, 2);
      return st(ev, "hunting", { ...s, hunter: { ...s.hunter, found_at: at(t0 - 48_000), private_code: "MZ4Q8" } });
    },
  },
  {
    chapter: "At the tree", title: "Claim your gift", tab: "tree",
    lines: ["Find the gift with code MZ4Q8 under the tree.", "Type the code in and snap a photo: it goes on the big screen.", "Tap Check in."],
    state: (ev, t0) => {
      const s = hunting(ev, t0, 22, 2);
      return st(ev, "hunting", { ...s, hunter: { ...s.hunter, found_at: at(t0 - 2 * MIN), private_code: "MZ4Q8" } });
    },
  },
  {
    chapter: "At the tree", title: "It's yours! Say thanks", tab: "tree",
    lines: ["Your Santa stays a secret. Forever.", "Send an anonymous thank-you.", "Unbox it and add photos to the gift photo wall."],
    state: (ev, t0) => {
      const s = hunting(ev, t0, 25, 2);
      return st(ev, "hunting", { ...s, hunter: { ...s.hunter, found_at: at(t0 - 5 * MIN), private_code: "MZ4Q8", checked_in_at: at(t0) } });
    },
  },
];

function wallFor(ev: EventInfo, state: MyState, t0: number): WallData {
  const phase = state.event.phase;
  const names = ["Mei Ling", "Jason", "Priya", "Daniel", "Aisyah", "Ken"];
  return {
    event: state.event, now: at(t0), total: 24,
    hidden: phase === "hiding" ? 15 : 24, found: phase === "hiding" ? 0 : 9,
    checked_in: phase === "hiding" ? 0 : 6, at_tree: phase === "hiding" ? 11 : 24,
    recent: phase === "hiding" ? [] : names.map((name, i) => ({ name, mine: false, checked_in_at: at(t0 - i * MIN), photo: null, thanks: null, seconds: 600 + i * 90 })),
    fastest: null, most_clues: null, gift_photos: [],
  };
}

/* ------------------------------------------------------------------ the presenter */

/** Page 0 is the party timeline; pages 1 and up are STEPS. */
const LAST = STEPS.length;
const pageTitles = ["Party day plan", ...STEPS.map((s) => s.title)];

/**
 * The timeline first, then the walkthrough. Big screen: step text on the left, the player app
 * on the right. Phones: text on top, the app below it.
 */
export function DemoHunt({ ev, back }: { ev: EventInfo; back: { href: string; label: string } }) {
  const [i, setI] = useState(0);
  const [t0, setT0] = useState(0); // when the current step opened; set after mount, never during prerender
  const [full, setFull] = useState(false);
  const now = useNow();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- on every arrival: Next keeps left pages alive, so start over from the timeline
    setI(0);
    setT0(Date.now());
  }, []);

  const goTo = useCallback((n: number) => {
    setI(Math.max(0, Math.min(LAST, n)));
    setT0(Date.now());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea")) return;
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); goTo(i + 1); }
      if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); goTo(i - 1); }
      if (e.key === "Home") goTo(0);
      if (e.key === "End") goTo(LAST);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, goTo]);

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  if (!now || !t0) return null;

  const step = i === 0 ? null : STEPS[i - 1];
  const chapters = [...new Set(STEPS.map((s) => s.chapter))];

  return (
    <div className="fixed inset-0 flex flex-col gap-4 overflow-y-auto bg-pine px-4 pt-4 lg:flex-row lg:gap-0 lg:overflow-hidden lg:p-0">
      <Snow />
      {/* On phones the section dissolves, so the app can sit between the text and the buttons. */}
      <section className="contents lg:relative lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-6 lg:px-[4vw] lg:py-[4vh]">
        <header className="flex shrink-0 items-center justify-between gap-3 lg:justify-start">
          <Link href={back.href} className="flex h-11 items-center gap-1.5 rounded-full border border-cream/30 px-4 text-sm font-semibold hover:bg-cream/10">
            <ArrowLeft size={16} aria-hidden="true" /> {back.label}
          </Link>
          {step && (
            <span className="flex items-center gap-1.5 rounded-full bg-berry px-3.5 py-1.5 text-sm font-bold uppercase tracking-widest text-white">
              <Presentation size={16} aria-hidden="true" /> Demo · not real
            </span>
          )}
          <button type="button" onClick={() => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
            aria-label={full ? "Exit full screen" : "Full screen"}
            className="ml-auto hidden h-11 w-11 items-center justify-center rounded-full border border-cream/30 hover:bg-cream/10 lg:flex">
            {full ? <Minimize size={18} aria-hidden="true" /> : <Maximize size={18} aria-hidden="true" />}
          </button>
        </header>

        {step ? (
          <>
            <ol className="flex shrink-0 flex-wrap gap-2" aria-label="Chapters">
              {chapters.map((c) => (
                <li key={c} className={`rounded-full px-4 py-1.5 text-[clamp(14px,1.2vw,20px)] font-semibold ${c === step.chapter ? "bg-gold text-[#1b140a]" : "hidden bg-cream/10 text-cream/60 lg:block"}`}>{c}</li>
              ))}
            </ol>
            <div key={i} className="pop flex shrink-0 flex-col gap-2 lg:flex-1 lg:shrink lg:justify-center lg:gap-[3vh]" aria-live="polite">
              <p className="font-serif text-lg font-bold text-gold lg:text-[clamp(22px,2.4vw,40px)]">Step {i}</p>
              <h1 className="font-serif text-[28px] font-bold leading-[1.05] lg:text-[clamp(40px,5vw,88px)]">{step.title}</h1>
              <ul className="flex flex-col gap-1.5 lg:gap-[1.6vh]">
                {(typeof step.lines === "function" ? step.lines(ev) : step.lines).map((l) => (
                  <li key={l} className="flex items-start gap-2.5 text-[15px] leading-snug lg:gap-4 lg:text-[clamp(20px,2vw,36px)]">
                    <span className="mt-[0.15em] flex h-[1.1em] w-[1.1em] shrink-0 items-center justify-center rounded-full bg-gold text-[#1b140a]"><Check size="0.7em" strokeWidth={3} aria-hidden="true" /></span>
                    {l}
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : (
          <PartyPlan name={ev.name} />
        )}

        <nav className="sticky bottom-0 z-10 order-last -mx-4 flex shrink-0 items-center gap-4 bg-pine px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 lg:static lg:order-none lg:mx-0 lg:bg-transparent lg:p-0" aria-label="Demo steps">
          <button type="button" onClick={() => goTo(i - 1)} disabled={i === 0} aria-label="Previous page"
            className="flex h-14 w-14 items-center justify-center rounded-full border border-cream/30 hover:bg-cream/10 disabled:opacity-30">
            <ChevronLeft size={28} aria-hidden="true" />
          </button>
          <ol className="hidden flex-1 flex-wrap items-center gap-2 lg:flex">
            {pageTitles.map((title, n) => (
              <li key={title}>
                <button type="button" onClick={() => goTo(n)} aria-label={n === 0 ? title : `Step ${n}: ${title}`} aria-current={n === i ? "step" : undefined}
                  className={`block h-3 rounded-full transition-all ${n === i ? "w-10 bg-gold" : n < i ? "w-3 bg-gold/60" : "w-3 bg-cream/25 hover:bg-cream/50"}`} />
              </li>
            ))}
          </ol>
          {step && <span className="mx-auto text-sm tabular-nums text-cream/60 lg:mx-0">{i} / {LAST}</span>}
          <button type="button" onClick={() => goTo(i + 1)} disabled={i === LAST}
            className="ml-auto flex h-14 items-center gap-2 rounded-full bg-berry px-6 text-lg font-semibold text-white hover:bg-berry-dark disabled:opacity-30">
            {step ? "Next" : "Start the demo"} <ChevronRight size={24} aria-hidden="true" />
          </button>
        </nav>
      </section>

      {step && <DemoPhone key={i} step={step} ev={ev} t0={t0} />}
    </div>
  );
}

/** The player app inside a phone frame. Taps do nothing, scrolling works. */
function DemoPhone({ step, ev, t0 }: { step: Step; ev: EventInfo; t0: number }) {
  const W = 390, BORDER = 12;
  const [{ scale, H }, setSize] = useState({ scale: 1, H: 812 });
  const slot = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const now = useNow();
  const state = useMemo(() => step.state(ev, t0), [step, ev, t0]);
  const wall = useMemo(() => wallFor(ev, state, t0), [ev, state, t0]);

  useLayoutEffect(() => {
    const fit = () => {
      if (window.innerWidth >= 1024) {
        const full = 812 + 2 * BORDER;
        setSize({ H: 812, scale: Math.min(1.35, (window.innerHeight * 0.94) / full, (window.innerWidth * 0.42) / (W + 2 * BORDER)) });
      } else if (slot.current) {
        // On a real phone, draw a shorter one so its text stays readable.
        const { clientWidth, clientHeight } = slot.current;
        const s = Math.min(1, clientWidth / (W + 2 * BORDER), clientHeight / (600 + 2 * BORDER));
        setSize({ scale: s, H: Math.min(812, clientHeight / s - 2 * BORDER) });
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const el = screen.current;
    if (!el || !step.scroll) return;
    const t = setTimeout(() => {
      if (step.scroll === "bottom") return el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      const target = el.querySelector(step.scroll!);
      if (target) el.scrollTo({ top: target.getBoundingClientRect().top / scale - el.getBoundingClientRect().top / scale + el.scrollTop - 160, behavior: "smooth" });
    }, 600);
    return () => clearTimeout(t);
  }, [step, scale]);

  const block = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); };
  const noop = async () => {};
  const go = () => {};
  const done = stepsDone(state);
  const R = num(FOR);

  return (
    <div ref={slot} className="relative min-h-[320px] flex-1 lg:flex lg:min-h-0 lg:flex-none lg:items-center lg:pr-[3vw]">
      {/* absolute on phones, so the drawing never stretches the space it is measured from */}
      <div className="absolute inset-x-0 top-0 mx-auto lg:static lg:mx-0" style={{ width: (W + 2 * BORDER) * scale, height: (H + 2 * BORDER) * scale }}>
        <div className="origin-top-left rounded-[52px] bg-[#0b0b0b] shadow-2xl ring-1 ring-cream/20"
          style={{ width: W + 2 * BORDER, height: H + 2 * BORDER, padding: BORDER, transform: `scale(${scale})` }}>
          {/* transform makes `position: fixed` inside the app stay inside the phone */}
          <div className="relative h-full w-full overflow-hidden rounded-[40px] bg-pine [transform:translateZ(0)]"
            onClickCapture={block} onSubmitCapture={block}>
            <DemoContext.Provider value={demoData}>
              <div ref={screen} className="h-full overflow-y-auto [scrollbar-width:none]">
                <div inert className="relative flex min-h-full flex-col">
                  <Snow />
                  <header className="sticky top-0 z-20 flex min-h-15 flex-wrap items-center justify-between gap-2 border-b border-cream/10 bg-pine/95 px-5 py-3 backdrop-blur">
                    <span className="min-w-0 truncate font-serif text-xl font-bold">{ev.name}</span>
                    <p className="flex items-center gap-1.5">
                      <span className="flex items-baseline gap-1 rounded-lg bg-pine-light/70 px-2 py-1">
                        <strong className="font-serif text-lg leading-none text-gold">{num(ME)}</strong>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/75">You are</span>
                      </span>
                      <span aria-hidden="true" className="text-cream/50">→</span>
                      <span className="flex items-baseline gap-1 rounded-lg bg-berry px-2 py-1">
                        <strong className="font-serif text-lg leading-none text-white">{R}</strong>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">You buy for</span>
                      </span>
                    </p>
                  </header>
                  <Lights />
                  <main className="relative flex flex-1 flex-col gap-5 px-5 pb-28 pt-5">
                    {step.tab === "home" && <HomeTab state={state} wall={wall} now={now} go={go} refresh={noop} />}
                    {step.tab === "gift" && <GiftTab state={state} now={now} go={go} refresh={noop} />}
                    {step.tab === "hide" && <HideTab state={state} now={now} refresh={noop} />}
                    {step.tab === "tree" && <TreeTab state={state} wall={wall} refresh={noop} go={go} />}
                  </main>
                </div>
              </div>

              <nav aria-label="Main" className="absolute inset-x-0 bottom-0 z-30 flex h-[76px] border-t border-cream/10 bg-pine-dark px-1.5 pb-2">
                {([
                  ["home", "Home", "home"],
                  ["hide", `Hide for ${R}`, "gift"],
                  ["gift", "Find Mine", "search"],
                  ["tree", "Tree", "tree"],
                ] as [Tab, string, "home" | "search" | "gift" | "tree"][]).map(([id, label, icon], n) => (
                  <span key={id} className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${step.tab === id ? "text-gold" : "text-cream/70"}`}>
                    {step.tab === id && <span aria-hidden="true" className="absolute inset-x-5 -top-px h-0.5 bg-gold" />}
                    <Icon name={icon} size={24} />
                    <span className="flex items-center gap-1">
                      <span aria-hidden="true" className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${done[n] ? "bg-gold text-[#1b140a]" : step.tab === id ? "bg-cream text-pine" : "bg-cream/15"}`}>
                        {done[n] ? <Check size={11} strokeWidth={4} /> : n + 1}
                      </span>
                      {label}
                    </span>
                  </span>
                ))}
              </nav>

              <div inert>
                {step.overlay === "draw" && <DrawReveal me={ME} santaFor={FOR} onDone={go} />}
                {step.overlay === "scan" && <FoundSheet initialCode="MERRY-307" onClose={go} onFound={go} />}
              </div>
            </DemoContext.Provider>
          </div>
        </div>
      </div>
    </div>
  );
}
