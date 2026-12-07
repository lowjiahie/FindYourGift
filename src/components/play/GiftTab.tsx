"use client";

import { useEffect, useState } from "react";
import { clock, num } from "@/lib/format";
import { errorText, supabase } from "@/lib/supabase";
import { useAuthedPhoto } from "@/lib/useAuthedPhoto";
import type { MyState, Tab } from "@/lib/types";
import { Chat } from "@/components/Chat";
import { Celebrate } from "@/components/Festive";
import { Scanner, codeFromScan } from "@/components/Scanner";
import { Button, Eyebrow, Field, Icon, Notice } from "@/components/ui";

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

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- arrived from a scanned QR card
    if (initialCode && phase === "hunting" && hunterThread && !foundAt) setScanOpen(true);
  }, [initialCode, phase, hunterThread, foundAt]);

  if (!hunter) return <Locked title="Your hunt starts after the draw" body="Once the host runs the draw, a QR card with your number will be hidden for you." />;

  if (phase === "setup" || phase === "hiding")
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-8 text-center">
        <div className="sticky-note flex h-36 w-36 -rotate-3 items-center justify-center"><Icon name="lock" size={44} /></div>
        <h1 className="font-serif text-3xl font-bold">Your sticky note is sealed</h1>
        <p className="max-w-xs text-cream/80">Everyone&apos;s note unlocks at the same moment, so nobody gets a head start.</p>
        <Notice tone={hunter.santa_ready ? "ok" : "info"}>
          {hunter.santa_ready ? "Your Santa has hidden your QR card. Get ready." : "Your Santa is still hiding your QR card."}
        </Notice>
      </div>
    );

  const start = event.hunt_started_at ? new Date(event.hunt_started_at).getTime() : now;
  const elapsed = (now - start) / 1000;

  async function nudge() {
    setNudgeMsg(null);
    const { error } = await supabase().rpc("nudge_santa");
    setNudgeMsg(error ? errorText(error) : "Your Santa got a buzz.");
  }

  return (
    <>
      <div className="flex items-end justify-between">
        <div>
          <Eyebrow>Find the QR card marked {num(me?.number)}</Eyebrow>
          <h1 className="font-serif text-3xl font-bold">{hunter.found_at ? "You found your card!" : phase === "ended" ? "The hunt is over" : "The hunt is on"}</h1>
        </div>
        {!hunter.found_at && phase === "hunting" && (
          <span className="text-lg font-semibold tabular-nums text-cream/80">{clock(elapsed)}</span>
        )}
      </div>

      {justFound && <Celebrate />}

      {hunter.found_at ? (
        <div className="pop flex flex-col items-center gap-4 py-4 text-center">
          <p className="text-cream/85">Found in {clock((new Date(hunter.found_at).getTime() - start) / 1000)}.</p>
          <PrivateCode code={hunter.private_code} />
          {!hunter.checked_in_at && phase === "hunting" && (
            <>
              <p className="max-w-xs text-cream/85">Go to the Christmas tree, find the gift with this code on it, and check in.</p>
              <Button onClick={() => go("tree")}><Icon name="tree" size={18} /> Go to the tree</Button>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="sticky-note pop mx-1 mt-2 -rotate-2 px-5 pb-5 pt-6">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-[#6b5a10]">From your Secret Santa</p>
            <p className="font-hand text-[28px] leading-tight">
              {hunter.note ?? "Your Santa hasn't stuck up the note yet. Give them a nudge!"}
            </p>
          </div>

          <Hints state={state} elapsed={elapsed} />

          {phase === "hunting" && (
            <div className="flex gap-2.5">
              <Button variant="ghost" className="flex-1 whitespace-nowrap" onClick={nudge}><Icon name="bell" size={18} />Nudge Santa</Button>
              <Button variant="gold" className="flex-[1.3]" onClick={() => setScanOpen(true)}><Icon name="qr" size={18} />Scan a card</Button>
            </div>
          )}
          {nudgeMsg && <Notice>{nudgeMsg}</Notice>}
        </>
      )}

      <h2 className="mt-2 text-base font-bold">Chat with your Secret Santa</h2>
      <p className="-mt-3 text-[13px] text-cream/75">Your Santa only sees you as &quot;Hunter {num(me?.number)}&quot;.</p>
      <Chat threadId={hunter.thread_id} as="hunter" otherLabel="Secret Santa" meLabel={`You · Hunter ${num(me?.number)}`}
        enabled={phase === "hunting"} disabledText="Chat is closed." onSeen={onSeen} />

      {scanOpen && <FoundSheet initialCode={initialCode} onClose={() => setScanOpen(false)} onFound={async () => { setScanOpen(false); setJustFound(true); await refresh(); }} />}
    </>
  );
}

export function PrivateCode({ code }: { code: string | null }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl bg-cream px-6 py-4 text-ink">
      <p className="text-xs font-bold uppercase tracking-widest text-berry">Your private code</p>
      <p className="font-mono text-4xl font-bold tracking-[0.25em]">{code ?? "·····"}</p>
      <p className="text-xs text-ink-soft">It&apos;s on the sticker of your gift under the tree</p>
    </div>
  );
}

/** Hint 2 and 3 unlock with time; the photo only when the Santa or host opens it. */
function Hints({ state, elapsed }: { state: MyState; elapsed: number }) {
  const { hunter, event } = state;
  const phase = event.phase;
  const photo = useAuthedPhoto(hunter?.has_photo_hint ? "/api/hint-photo" : null);
  if (!hunter) return null;
  const rows = [
    { n: 2, text: hunter.hint2, at: (event.hint2_after_min ?? 15) * 60 },
    { n: 3, text: hunter.hint3, at: (event.hint3_after_min ?? 30) * 60 },
  ];
  return (
    <div className="divide-y divide-cream/10 border-y border-cream/15">
      {rows.map((h) => {
        const open = hunter.level >= h.n;
        return (
          <div key={h.n} className={`flex items-start gap-3 py-3 ${open ? "" : "text-cream/55"}`}>
            <Icon name={open ? "bulb" : "lock"} size={18} className={`mt-0.5 shrink-0 ${open ? "text-gold" : ""}`} />
            <div>
              <p className="text-[13px] font-semibold">Hint {h.n}{open ? " · unlocked" : ""}</p>
              <p className="text-[15px] leading-snug">
                {open ? h.text || "Ask your Santa in the chat!" : phase === "ended" ? "Not unlocked before the event ended." : `Unlocks in ${clock(h.at - elapsed)}`}
              </p>
            </div>
          </div>
        );
      })}
      <div className={`flex items-start gap-3 py-3 ${hunter.has_photo_hint ? "" : "text-cream/55"}`}>
        <Icon name={hunter.has_photo_hint ? "camera" : "lock"} size={18} className={`mt-0.5 shrink-0 ${hunter.has_photo_hint ? "text-gold" : ""}`} />
        <div className="flex-1">
          <p className="text-[13px] font-semibold">Last hint · photo of the spot{hunter.has_photo_hint ? " · unlocked" : ""}</p>
          {!hunter.has_photo_hint ? (
            <p className="text-[15px] leading-snug">Your Santa or the host can reveal it if you&apos;re stuck.</p>
          ) : photo.src ? (
            // eslint-disable-next-line @next/next/no-img-element -- private photo from our API
            <img src={photo.src} alt="Where your QR card is hidden" className="mt-2 max-h-72 w-full rounded-xl object-cover" />
          ) : (
            <p className="text-[15px]">{photo.failed ? "Couldn't load the photo. Pull to refresh." : "Loading the photo…"}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function FoundSheet({ initialCode, onClose, onFound }: { initialCode?: string; onClose: () => void; onFound: () => void }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [camera, setCamera] = useState(!initialCode);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function check(value: string) {
    setBusy(true);
    setErr(null);
    const { data, error } = await supabase().rpc("confirm_found", { p_code: value });
    setBusy(false);
    if (error) return setErr(errorText(error));
    if (data === "ok") return onFound();
    setCamera(false);
    setErr(data === "not_yours"
      ? "That card belongs to someone else. Put it back exactly where you found it."
      : "We don't know that code. Check the card again.");
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-[#04100c]/75" onClick={onClose}>
      <form role="dialog" aria-modal="true" aria-label="Scan your QR card" onSubmit={(e) => { e.preventDefault(); check(code); }} onClick={(e) => e.stopPropagation()}
        className="pop mx-auto flex max-h-[92dvh] w-full max-w-md flex-col gap-3.5 overflow-y-auto rounded-t-2xl bg-cream p-6 pb-8 text-ink">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold">Found a QR card?</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center"><Icon name="x" /></button>
        </div>
        {camera ? (
          <Scanner hint="Point at the QR card" onResult={(text) => {
            const c = codeFromScan(text, "t");
            setCode(c);
            setCamera(false);
            if (c) void check(c);
            else setErr("That QR isn't a gift card. The tree QR is for check-in, in the Tree tab.");
          }} />
        ) : (
          <button type="button" onClick={() => { setErr(null); setCamera(true); }}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg border-[1.5px] border-pine font-semibold text-pine">
            <Icon name="qr" size={20} /> Scan with the camera
          </button>
        )}
        <label htmlFor="tagcode" className="text-sm text-ink-soft">Or type the public code printed under the QR</label>
        <Field id="tagcode" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(null); }}
          placeholder="HOLLY-123" autoCapitalize="characters" className="text-center text-lg tracking-[0.2em]" />
        {err && <p role="alert" className="text-sm font-semibold text-berry-dark">{err}</p>}
        <Button disabled={busy || code.trim().length < 4}>{busy ? "Checking…" : "Check this card"}</Button>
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
