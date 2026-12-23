"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight, BellRing, Camera, CheckCircle2, Clock, Hourglass, Lightbulb, Lock, MessageCircle, QrCode, ScanLine, Sparkles,
  StickyNote, TreePine, Undo2, X,
} from "lucide-react";
import { clock, num } from "@/lib/format";
import { errorText, supabase } from "@/lib/supabase";
import { useAuthedPhoto } from "@/lib/useAuthedPhoto";
import type { MyState, Tab } from "@/lib/types";
import { Chat } from "@/components/Chat";
import { Celebrate } from "@/components/Festive";
import { Scanner, codeFromScan } from "@/components/Scanner";
import { Button, Field } from "@/components/ui";
import { Chip, HintLadder } from "./Bits";

/** Hunting for my QR card. My Santa is only ever "Secret Santa". */
export function GiftTab({ state, now, go, refresh, initialCode, onSeen }: {
  state: MyState; now: number; go: (t: Tab) => void; refresh: () => Promise<void>; initialCode?: string;
  onSeen?: (thread: string, id: number) => void;
}) {
  const { event, hunter, me } = state;
  const phase = event.phase;
  const [scanOpen, setScanOpen] = useState(false);
  const [justFound, setJustFound] = useState(false);
  const [nudgeMsg, setNudgeMsg] = useState<string | null>(null);
  const hunterThread = hunter?.thread_id;
  const foundAt = hunter?.found_at;
  const N = num(me?.number);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- arrived from a scanned QR card
    if (initialCode && phase === "hunting" && hunterThread && !foundAt) setScanOpen(true);
  }, [initialCode, phase, hunterThread, foundAt]);

  if (!hunter) return <Locked title="Your hunt starts after the draw" body="Once the host runs the draw, a public QR code with your number will be hidden for you." />;

  if (phase === "setup" || phase === "hiding")
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-5 py-8 text-center">
        <div className="sticky-note sway flex h-36 w-36 items-center justify-center">
          <Lock size={46} className="wiggle" aria-hidden="true" />
        </div>
        <h1 className="font-serif text-3xl font-bold">Your riddle is sealed</h1>
        <p className="flex flex-wrap justify-center gap-2">
          <Chip icon={Clock}>Opens when the hunt starts</Chip>
          <Chip icon={QrCode}>Find card <span className="secret">{N}</span></Chip>
        </p>
        <p className={`pop flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${hunter.santa_ready ? "bg-gold/20 text-gold" : "bg-cream/10 text-cream/80"}`}>
          {hunter.santa_ready
            ? <><CheckCircle2 size={18} aria-hidden="true" /> Your Santa has hidden your QR code</>
            : <><Hourglass size={18} className="spin-slow" aria-hidden="true" /> Your Santa is still hiding it</>}
        </p>
      </div>
    );

  const start = event.hunt_started_at ? new Date(event.hunt_started_at).getTime() : now;
  const elapsed = (now - start) / 1000;

  async function nudge() {
    setNudgeMsg(null);
    const { error } = await supabase().rpc("nudge_santa");
    setNudgeMsg(error ? errorText(error) : "Buzz sent! Your Santa will send a clue.");
  }

  return (
    <>
      <header className="flex items-center gap-4">
        <span className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl shadow-lg ${hunter.found_at ? "bg-gold text-[#1b140a]" : "bob bg-pine-light text-gold"}`}>
          <QrCode size={22} aria-hidden="true" />
          <span className="secret font-serif text-2xl font-bold leading-none">{N}</span>
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-serif text-3xl font-bold leading-tight">{hunter.found_at ? "QR code found!" : phase === "ended" ? "Hunt is over" : "Find your QR code"}</h1>
          {!hunter.found_at && phase === "hunting" && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-cream/80">
              <span className="live-dot h-2 w-2 rounded-full bg-berry" aria-hidden="true" /> Hunting {clock(elapsed)}
            </p>
          )}
        </div>
      </header>

      {justFound && <Celebrate />}

      {hunter.found_at ? (
        <>
          <Found state={state} start={start} go={go} />
          {/* The clues you unlocked stay here after finding the QR code. */}
          <details className="group rounded-2xl" open={hunter.level > 1 || hunter.has_photo_hint}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-cream/80">
              <StickyNote size={16} className="text-gold" aria-hidden="true" /> Your riddle and hints
              <span className="ml-auto text-xs text-cream/50 group-open:hidden">Show</span>
            </summary>
            <div className="mt-2 flex flex-col gap-3">
              <div className="sticky-note -rotate-1 px-5 pb-4 pt-5"><p className="font-hand text-2xl leading-tight">{hunter.note}</p></div>
              <Hints state={state} elapsed={elapsed} />
            </div>
          </details>
        </>
      ) : (
        <>
          <div className="sticky-note pop mx-1 -rotate-2 px-5 pb-5 pt-6">
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#6b5a10]"><StickyNote size={13} aria-hidden="true" /> From your Secret Santa</p>
            <p className="font-hand text-[28px] leading-tight">
              {hunter.note ?? "No riddle yet. Give your Santa a nudge!"}
            </p>
          </div>

          <Hints state={state} elapsed={elapsed} />

          {phase === "hunting" && (
            <div className="flex flex-col gap-2.5">
              <Button variant="gold" className="min-h-16 text-lg" onClick={() => setScanOpen(true)}>
                <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-md">
                  <QrCode size={26} aria-hidden="true" /><span className="scanline" aria-hidden="true" />
                </span>
                Found the public QR code? Scan or type it
              </Button>
              <Button variant="ghost" onClick={nudge}><BellRing size={18} className="wiggle" aria-hidden="true" /> Stuck? Nudge your Santa</Button>
            </div>
          )}
          {nudgeMsg && <p role="status" className="pop flex items-center justify-center gap-2 text-sm font-semibold text-gold"><BellRing size={16} aria-hidden="true" /> {nudgeMsg}</p>}
        </>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold"><MessageCircle size={18} className="text-gold" aria-hidden="true" /> Chat with your Santa</h2>
        <p className="-mt-2 text-[13px] text-cream/70">They only see you as &quot;Hunter {N}&quot;. Try yes / no questions.</p>
        <Chat threadId={hunter.thread_id} as="hunter" otherLabel="Secret Santa" meLabel={`You · Hunter ${N}`}
          enabled={phase === "hunting"} disabledText="Chat is closed." onSeen={onSeen} />
      </section>

      {scanOpen && <FoundSheet initialCode={initialCode} onClose={() => setScanOpen(false)} onFound={async () => { setScanOpen(false); setJustFound(true); await refresh(); }} />}
    </>
  );
}

/** After the card: the private code and the three moves at the tree. */
function Found({ state, start, go }: { state: MyState; start: number; go: (t: Tab) => void }) {
  const hunter = state.hunter!;
  const claimed = !!hunter.checked_in_at;
  const steps = [
    { icon: TreePine, text: "Go to the Christmas tree" },
    { icon: StickyNote, text: `Find the gift with private code ${hunter.private_code ?? ""}` },
    { icon: Camera, text: "Type the private code in + snap a photo" },
  ];
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <p className="flex items-center gap-1.5 text-cream/85"><Sparkles size={16} className="sparkle text-gold" aria-hidden="true" /> Found in {clock((new Date(hunter.found_at!).getTime() - start) / 1000)}</p>
      <PrivateCode code={hunter.private_code} />
      {claimed ? (
        <p className="pop flex items-center gap-2 rounded-full bg-gold/20 px-4 py-2 font-semibold text-gold"><CheckCircle2 size={18} aria-hidden="true" /> Gift claimed. Merry Christmas!</p>
      ) : state.event.phase === "hunting" ? (
        <>
          <ol className="flex w-full flex-col gap-2 text-left">
            {steps.map(({ icon: Icon, text }, i) => (
              <li key={text} className="pop flex items-center gap-3 rounded-xl bg-cream/5 px-3 py-2.5" style={{ animationDelay: `${0.15 * (i + 1)}s`, animationFillMode: "both" }}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold"><Icon size={18} aria-hidden="true" /></span>
                <span className="text-[15px] font-semibold">{text}</span>
              </li>
            ))}
          </ol>
          <Button onClick={() => go("tree")} className="glow">Go to the tree <ArrowRight size={18} aria-hidden="true" /></Button>
        </>
      ) : null}
    </div>
  );
}

export function PrivateCode({ code }: { code: string | null }) {
  return (
    <div className="pop relative flex flex-col items-center gap-1 rounded-2xl bg-cream px-6 py-4 text-ink shadow-xl">
      <Sparkles size={20} className="sparkle absolute -left-2 -top-2 text-gold" aria-hidden="true" />
      <Sparkles size={16} className="sparkle absolute -bottom-1.5 -right-1.5 text-gold" style={{ animationDelay: "0.7s" }} aria-hidden="true" />
      <p className="text-xs font-bold uppercase tracking-widest text-berry">Your private code</p>
      <p className="font-mono text-4xl font-bold tracking-[0.25em]">{code ?? "·····"}</p>
      <p className="flex items-center gap-1 text-xs text-ink-soft"><StickyNote size={12} aria-hidden="true" /> On a sticky note on your gift</p>
    </div>
  );
}

/** The ladder of clues, then the unlocked ones and when the next one opens. */
function Hints({ state, elapsed }: { state: MyState; elapsed: number }) {
  const { hunter, event } = state;
  const phase = event.phase;
  const photo = useAuthedPhoto(hunter?.has_photo_hint ? "/api/hint-photo" : null);
  if (!hunter) return null;
  const timed = [
    { n: 2, text: hunter.hint2, at: (event.hint2_after_min ?? 15) * 60 },
    { n: 3, text: hunter.hint3, at: (event.hint3_after_min ?? 30) * 60 },
  ];
  const next = timed.find((h) => hunter.level < h.n);
  const prevAt = next ? (timed.find((h) => h.n === next.n - 1)?.at ?? 0) : 0;
  const pct = next ? Math.min(100, Math.max(0, ((elapsed - prevAt) / (next.at - prevAt)) * 100)) : 100;

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-pine-dark/70 p-4" aria-label="Your clues">
      <HintLadder level={hunter.level} />

      {next && phase === "hunting" && (
        <div className="flex flex-col gap-1.5">
          <p className="flex items-center justify-between text-[13px] font-semibold text-cream/75">
            <span className="flex items-center gap-1.5"><Clock size={14} aria-hidden="true" /> Hint {next.n} unlocks in</span>
            <span className="tabular-nums text-gold">{clock(Math.max(0, next.at - elapsed))}</span>
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-cream/10"><div className="h-full rounded-full bg-gold transition-all duration-1000" style={{ width: `${pct}%` }} /></div>
          <p className="text-[12px] text-cream/70">💡 Hint 2 opens at {timed[0].at / 60} min, hint 3 at {timed[1].at / 60} min, from the start of the hunt.</p>
        </div>
      )}

      {timed.filter((h) => hunter.level >= h.n).map((h) => (
        <div key={h.n} className="pop flex items-start gap-3 rounded-xl bg-cream/5 p-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold text-[#1b140a]"><Lightbulb size={16} aria-hidden="true" /></span>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-gold">Hint {h.n}</p>
            <p className="text-[15px] leading-snug">{h.text || "Ask your Santa in the chat!"}</p>
          </div>
        </div>
      ))}

      {hunter.has_photo_hint ? (
        <div className="pop flex flex-col gap-2 rounded-xl bg-cream/5 p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-gold"><Camera size={14} aria-hidden="true" /> The hiding spot</p>
          {photo.src ? (
            // eslint-disable-next-line @next/next/no-img-element -- private photo from our API
            <img src={photo.src} alt="Where your QR card is hidden" className="max-h-72 w-full rounded-lg object-cover" />
          ) : (
            <p className="text-[15px]">{photo.failed ? "Couldn't load the photo. Try again in a moment." : "Loading the photo…"}</p>
          )}
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-[13px] text-cream/60"><Camera size={14} aria-hidden="true" /> Really stuck? Your Santa or the host can show you a photo of the spot.</p>
      )}
    </section>
  );
}

export function FoundSheet({ initialCode, onClose, onFound }: { initialCode?: string; onClose: () => void; onFound: () => void }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [camera, setCamera] = useState(!initialCode);
  const [err, setErr] = useState<string | null>(null);
  const [notYours, setNotYours] = useState(false);
  const [busy, setBusy] = useState(false);

  async function check(value: string) {
    setBusy(true);
    setErr(null);
    setNotYours(false);
    const { data, error } = await supabase().rpc("confirm_found", { p_code: value });
    setBusy(false);
    if (error) return setErr(errorText(error));
    if (data === "ok") return onFound();
    setCamera(false);
    if (data === "not_yours") setNotYours(true);
    else setErr("We don't know that code. Check the card again.");
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-[#04100c]/75" onClick={onClose}>
      <form role="dialog" aria-modal="true" aria-label="Scan your QR card" onSubmit={(e) => { e.preventDefault(); check(code); }} onClick={(e) => e.stopPropagation()}
        className="pop mx-auto flex max-h-[92dvh] w-full max-w-md flex-col gap-3.5 overflow-y-auto rounded-t-2xl bg-cream p-6 pb-8 text-ink">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-serif text-2xl font-bold"><ScanLine size={24} className="text-berry" aria-hidden="true" /> Check the public QR code</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center"><X size={22} aria-hidden="true" /></button>
        </div>
        {notYours && (
          <div role="alert" className="pop flex items-center gap-3 rounded-xl bg-berry/10 p-3">
            <Undo2 size={26} className="wiggle shrink-0 text-berry" aria-hidden="true" />
            <p className="text-sm"><b className="block text-berry-dark">Not your QR code!</b> Put it back exactly where you found it.</p>
          </div>
        )}
        <label htmlFor="tagcode" className="text-sm text-ink-soft">Type the public code printed under the QR</label>
        <Field id="tagcode" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(null); setNotYours(false); }}
          placeholder="HOLLY-123" autoCapitalize="characters" className="text-center text-lg tracking-[0.2em]" />
        {err && <p role="alert" className="text-sm font-semibold text-berry-dark">{err}</p>}
        <Button disabled={busy || code.trim().length < 4}>{busy ? "Checking…" : "Check this card"}</Button>
        <p className="flex items-center gap-3 text-sm text-ink-soft" aria-hidden="true"><span className="h-px flex-1 bg-ink/15" />or scan it<span className="h-px flex-1 bg-ink/15" /></p>
        {camera ? (
          <Scanner hint="Point at the public QR code" onResult={(text) => {
            const c = codeFromScan(text, "t");
            setCode(c);
            setCamera(false);
            if (c) void check(c);
            else setErr("That QR isn't a gift card. The tree QR is for check-in, in the Tree tab.");
          }} />
        ) : (
          <button type="button" onClick={() => { setErr(null); setNotYours(false); setCamera(true); }}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg border-[1.5px] border-pine font-semibold text-pine">
            <QrCode size={20} aria-hidden="true" /> {notYours ? "Scan another QR code" : "Scan with the camera"}
          </button>
        )}
      </form>
    </div>
  );
}

export function Locked({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-cream/10 text-gold"><Lock size={30} className="wiggle" aria-hidden="true" /></span>
      <h1 className="font-serif text-2xl font-bold">{title}</h1>
      <p className="max-w-xs text-cream/80">{body}</p>
    </div>
  );
}
