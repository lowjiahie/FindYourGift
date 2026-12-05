"use client";

import { useEffect, useState } from "react";
import { clock, num } from "@/lib/format";
import { errorText, supabase } from "@/lib/supabase";
import type { MyState, Tab } from "@/lib/types";
import { Chat } from "@/components/Chat";
import { Celebrate } from "@/components/Festive";
import { Button, Eyebrow, Field, Icon, Notice } from "@/components/ui";

/** The gift I'm hunting for. My Santa is only ever "Secret Santa". */
export function GiftTab({ state, now, go, refresh, initialCode }: {
  state: MyState; now: number; go: (t: Tab) => void; refresh: () => Promise<void>; initialCode?: string;
}) {
  const { event, hunter, me } = state;
  const phase = event.phase;
  const [scanOpen, setScanOpen] = useState(false);
  const [justFound, setJustFound] = useState(false);
  const [nudgeMsg, setNudgeMsg] = useState<string | null>(null);
  const hunterThread = hunter?.thread_id;
  const foundAt = hunter?.found_at;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- arrived from a scanned gift tag
    if (initialCode && phase === "hunting" && hunterThread && !foundAt) setScanOpen(true);
  }, [initialCode, phase, hunterThread, foundAt]);

  if (!hunter) return <Locked title="Your hunt starts after the draw" body="Once the host runs the draw, a gift with your number will be hidden for you." />;

  if (phase === "setup" || phase === "hiding")
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-8 text-center">
        <div className="sticky-note flex h-36 w-36 -rotate-3 items-center justify-center"><Icon name="lock" size={44} /></div>
        <h1 className="font-serif text-3xl font-bold">Your sticky note is sealed</h1>
        <p className="max-w-xs text-cream/80">Everyone&apos;s note unlocks at the same moment, so nobody gets a head start.</p>
        <Notice tone={hunter.santa_ready ? "ok" : "info"}>
          {hunter.santa_ready ? "Your Santa has hidden your gift. Get ready." : "Your Santa is still hiding your gift."}
        </Notice>
      </div>
    );

  const start = event.hunt_started_at ? new Date(event.hunt_started_at).getTime() : now;
  const elapsed = (now - start) / 1000;
  const hints = [
    { n: 2, text: hunter.hint2, at: (event.hint2_after_min ?? 15) * 60 },
    { n: 3, text: hunter.hint3, at: (event.hint3_after_min ?? 30) * 60 },
  ];

  async function nudge() {
    setNudgeMsg(null);
    const { error } = await supabase().rpc("nudge_santa");
    setNudgeMsg(error ? errorText(error) : "Your Santa got a buzz.");
  }

  return (
    <>
      <div className="flex items-end justify-between">
        <div>
          <Eyebrow>Find the gift tagged {num(me?.number)} (yours)</Eyebrow>
          <h1 className="font-serif text-3xl font-bold">{hunter.found_at ? "You found it!" : phase === "ended" ? "The hunt is over" : "The hunt is on"}</h1>
        </div>
        {!hunter.found_at && phase === "hunting" && (
          <span className="text-lg font-semibold tabular-nums text-cream/80">{clock(elapsed)}</span>
        )}
      </div>

      {justFound && <Celebrate />}

      {hunter.found_at ? (
        <div className="pop flex flex-col items-center gap-4 py-6 text-center">
          <Icon name="gift" size={80} stroke={1.4} className="text-gold" />
          <p className="text-cream/85">Found in {clock((new Date(hunter.found_at).getTime() - start) / 1000)}. {phase === "hunting" && " Carry it to the Christmas tree to check in."}</p>
          {!hunter.checked_in_at && phase === "hunting" && <Button onClick={() => go("tree")}>Take it to the tree</Button>}
        </div>
      ) : (
        <>
          <div className="sticky-note pop mx-1 mt-2 -rotate-2 px-5 pb-5 pt-6">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-[#6b5a10]">From your Secret Santa</p>
            <p className="font-hand text-[28px] leading-tight">
              {hunter.note ?? "Your Santa hasn't stuck up the note yet. Give them a nudge!"}
            </p>
          </div>

          <div className="divide-y divide-cream/10 border-y border-cream/15">
            {hints.map((h) => {
              const open = hunter.level >= h.n;
              return (
                <div key={h.n} className={`flex items-start gap-3 py-3 ${open ? "" : "text-cream/55"}`}>
                  <Icon name={open ? "bulb" : "lock"} size={18} className={`mt-0.5 shrink-0 ${open ? "text-gold" : ""}`} />
                  <div>
                    <p className="text-[13px] font-semibold">Hint {h.n}{open ? " · unlocked" : ""}</p>
                    <p className="text-[15px] leading-snug">
                      {open ? h.text || "Your Santa didn't write this one. Ask them in the chat!" : phase === "ended" ? "Not unlocked before the event ended." : `Unlocks in ${clock(h.at - elapsed)}`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {phase === "hunting" && (
            <div className="flex gap-2.5">
              <Button variant="ghost" className="flex-1 whitespace-nowrap" onClick={nudge}><Icon name="bell" size={18} />Nudge Santa</Button>
              <Button variant="gold" className="flex-[1.3]" onClick={() => setScanOpen(true)}><Icon name="qr" size={18} />I found it!</Button>
            </div>
          )}
          {nudgeMsg && <Notice>{nudgeMsg}</Notice>}
        </>
      )}

      <h2 className="mt-2 text-base font-bold">Chat with your Secret Santa</h2>
      <p className="-mt-3 text-[13px] text-cream/75">Your Santa only sees you as &quot;Hunter {num(me?.number)}&quot;.</p>
      <Chat threadId={hunter.thread_id} as="hunter" otherLabel="Secret Santa" meLabel={`You · Hunter ${num(me?.number)}`}
        enabled={phase === "hunting"} disabledText="Chat is closed." />

      {scanOpen && <FoundSheet initialCode={initialCode} onClose={() => setScanOpen(false)} onFound={async () => { setScanOpen(false); setJustFound(true); await refresh(); }} />}
    </>
  );
}

function FoundSheet({ initialCode, onClose, onFound }: { initialCode?: string; onClose: () => void; onFound: () => void }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { data, error } = await supabase().rpc("confirm_found", { p_code: code });
    setBusy(false);
    if (error) return setErr(errorText(error));
    if (data === "ok") return onFound();
    setErr(data === "not_yours"
      ? "That tag belongs to someone else. Put it back exactly where you found it."
      : "We don't know that code. Check the tag again.");
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-[#04100c]/75" onClick={onClose}>
      <form role="dialog" aria-modal="true" aria-label="Confirm your gift" onSubmit={confirm} onClick={(e) => e.stopPropagation()}
        className="pop mx-auto flex w-full max-w-md flex-col gap-3.5 rounded-t-2xl bg-cream p-6 pb-8 text-ink">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold">Is this your gift?</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center"><Icon name="x" /></button>
        </div>
        <p className="text-sm text-ink-soft">Scan the QR on the gift tag with your phone camera, or type the code written on it.</p>
        <label htmlFor="tagcode" className="sr-only">Tag code</label>
        <Field id="tagcode" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(null); }}
          placeholder="HOLLY-123" autoCapitalize="characters" className="text-center text-lg tracking-[0.2em]" />
        {err && <p role="alert" className="text-sm font-semibold text-berry-dark">{err}</p>}
        <Button disabled={busy || code.trim().length < 4}>{busy ? "Checking…" : "Confirm"}</Button>
      </form>
    </div>
  );
}

export function Locked({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center">
      <Icon name="lock" size={40} className="text-gold" />
      <h1 className="font-serif text-2xl font-bold">{title}</h1>
      <p className="max-w-xs text-cream/80">{body}</p>
    </div>
  );
}
