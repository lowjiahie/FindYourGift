"use client";

import { useState } from "react";
import Link from "next/link";
import { clock, num } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { errorText, supabase } from "@/lib/supabase";
import type { MyState } from "@/lib/types";
import { Chat } from "@/components/Chat";
import { Button, Eyebrow, Field, Icon, Notice } from "@/components/ui";
import { Locked } from "./GiftTab";

/** My job as Santa: hide the QR card, put the gift under the tree, guide the hunter. */
export function HideTab({ state, now, refresh, onSeen }: {
  state: MyState; now: number; refresh: () => Promise<void>; onSeen?: (thread: string, id: number) => void;
}) {
  const { santa, event } = state;
  const phase = event.phase;
  const [editing, setEditing] = useState(false);

  if (!santa) return <Locked title="No Santa job yet" body="After the draw you'll get a number to buy a gift for." />;
  const R = num(santa.recipient_number);
  const canEdit = phase === "hiding" || phase === "hunting";
  const submitted = !!santa.hidden_at;
  const showForm = canEdit && (!submitted || editing);

  return (
    <>
      <div>
        <Eyebrow>You send to {R} · your name stays hidden</Eyebrow>
        <h1 className="font-serif text-3xl font-bold">{submitted ? `Help ${R} find it` : `Your Santa job for ${R}`}</h1>
      </div>

      <section className="border-l-2 border-gold pl-3">
        <h2 className="text-[13px] font-semibold text-gold">{R}&apos;s wish</h2>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-snug">
          {santa.recipient_wish ?? (phase === "hiding" ? `${R} hasn't written a wish yet. Check back before you shop.` : "No wish was written. Surprise them!")}
        </p>
      </section>

      <section className="flex flex-col gap-3 border-t border-cream/15 pt-4">
        <h2 className="text-base font-bold">Your two codes</h2>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-cream/10 p-3">
            <p className="text-[12px] font-semibold text-gold">QR card · hide this</p>
            <p className="font-mono text-lg font-bold tracking-wide">{santa.tag_code}</p>
            <p className="text-[12px] leading-snug text-cream/70">Hide it for {R} to find.</p>
          </div>
          <div className="rounded-xl bg-cream/10 p-3">
            <p className="text-[12px] font-semibold text-gold">Private code · for the gift</p>
            <p className="font-mono text-lg font-bold tracking-[0.15em]">{santa.private_code}</p>
            <p className="text-[12px] leading-snug text-cream/70">Write it on a sticky note, stick it on the gift, put it under the tree.</p>
          </div>
        </div>
        <Link href="/play/tag" className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-gold underline">
          <Icon name="print" size={18} /> Lost the card? Print it yourself
        </Link>
      </section>

      {phase === "setup" ? null : showForm ? (
        <HideForm state={state} refresh={refresh} onSaved={async () => { setEditing(false); await refresh(); }} onCancel={submitted ? () => setEditing(false) : undefined} />
      ) : (
        <>
          <div className="flex items-center gap-3 border-y border-cream/15 py-3">
            <div className="flex-1">
              <p className="font-bold">Hunter {R}</p>
              <p className="text-[13px] text-cream/75">{hunterStatus(state, now)}</p>
            </div>
            {phase === "hunting" && <span className="text-sm font-semibold text-gold">{santa.hunter_level >= 4 ? "Photo shown" : `Hint ${santa.hunter_level}/3`}</span>}
          </div>
          {phase === "hunting" && !santa.found_at && <UnlockNext level={santa.hunter_level} refresh={refresh} />}
          <div className="sticky-note rotate-1 px-5 pb-5 pt-6">
            <p className="font-hand text-2xl leading-tight">{santa.note}</p>
          </div>
          {canEdit && <Button variant="ghost" onClick={() => setEditing(true)}>Edit note and hints</Button>}
          {santa.thanks && <Notice tone="ok">Hunter {R} says: &ldquo;{santa.thanks}&rdquo;</Notice>}
        </>
      )}

      {(phase === "hunting" || phase === "ended") && (
        <>
          <h2 className="mt-2 text-base font-bold">Chat with Hunter {R}</h2>
          <p className="-mt-3 text-[13px] text-cream/75">Both sides stay anonymous: you are &quot;Secret Santa&quot;, they are &quot;Hunter {R}&quot;.</p>
          <Chat threadId={santa.thread_id} as="santa" otherLabel={`Hunter ${R}`} meLabel="You · as Secret Santa"
            enabled={phase === "hunting"} disabledText="Chat is closed." onSeen={onSeen} />
        </>
      )}
    </>
  );
}

function UnlockNext({ level, refresh }: { level: number; refresh: () => Promise<void> }) {
  const [msg, setMsg] = useState<string | null>(null);
  if (level >= 4) return <Notice tone="ok">Every hint and the photo are open to your hunter.</Notice>;
  async function unlock() {
    const { error } = await supabase().rpc("santa_unlock_next");
    setMsg(error ? errorText(error) : null);
    await refresh();
  }
  return (
    <>
      <Button variant="gold" onClick={unlock}>
        <Icon name={level === 3 ? "camera" : "bulb"} size={18} />
        {level === 3 ? "Show them the photo of the spot" : `Unlock hint ${level + 1} now`}
      </Button>
      {msg && <Notice tone="error">{msg}</Notice>}
    </>
  );
}

function hunterStatus(state: MyState, now: number) {
  const s = state.santa!;
  if (state.event.phase === "hiding") return "Waiting for the hunt to start";
  if (s.checked_in_at) return "Found the card and claimed the gift!";
  if (s.found_at) return "Found the card! On the way to the tree";
  const start = state.event.hunt_started_at ? new Date(state.event.hunt_started_at).getTime() : now;
  return `Searching for ${clock((now - start) / 1000)}`;
}

function HideForm({ state, refresh, onSaved, onCancel }: { state: MyState; refresh: () => Promise<void>; onSaved: () => void; onCancel?: () => void }) {
  const santa = state.santa!;
  const R = num(santa.recipient_number);
  const submitted = !!santa.hidden_at;
  const [note, setNote] = useState(santa.note ?? "");
  const [hint2, setHint2] = useState(santa.hint2 ?? "");
  const [hint3, setHint3] = useState(santa.hint3 ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState<"draft" | "submit" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const h2 = state.event.hint2_after_min ?? 15;
  const h3 = state.event.hint3_after_min ?? 30;
  const hasPhoto = !!photo || santa.has_spot_photo;
  const missing = [!note.trim() && "the sticky note", !hint2.trim() && "hint 2", !hint3.trim() && "hint 3", !hasPhoto && "a photo of the spot"].filter(Boolean) as string[];

  async function save(submit: boolean) {
    if (submit && missing.length) return setErr(`Still needed: ${missing.join(", ")}.`);
    setBusy(submit ? "submit" : "draft");
    setErr(null);
    setSaved(false);
    try {
      const sb = supabase();
      let path: string | null = null;
      if (photo) {
        const { data: u } = await sb.auth.getUser();
        path = `${u.user!.id}/${crypto.randomUUID()}.jpg`;
        const up = await sb.storage.from("spots").upload(path, await compressImage(photo), { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        setPhoto(null);
      }
      const { error } = await sb.rpc("save_clues", { p_note: note, p_hint2: hint2, p_hint3: hint3, p_spot_path: path, p_submit: submit });
      if (error) throw error;
      if (submit) onSaved();
      else {
        await refresh();
        setSaved(true);
      }
    } catch (e2) {
      setErr(errorText(e2));
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(true); }} className="flex flex-col gap-6">
      <p className="text-sm text-cream/80">All four are required. You can save a draft now and finish on the day.</p>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-bold">1 · Sticky note</h2>
        <p className="text-sm text-cream/80">{R} sees this the second the hunt starts. Make it a riddle, not a map.</p>
        <div className="sticky-note -rotate-[1.5deg] px-5 pb-4 pt-6">
          <label htmlFor="note" className="sr-only">Sticky note</label>
          <textarea id="note" rows={4} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="Where the beans live and the mornings begin… look up high."
            className="min-h-32 w-full resize-none bg-transparent font-hand text-[26px] leading-tight text-sticky-ink placeholder:text-sticky-ink/55 focus-visible:outline-none" />
          <p className="text-right font-hand text-xl">— your Secret Santa</p>
        </div>
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="text-base font-bold">2 · Two backup hints</h2>
        <p className="text-sm text-cream/80">They unlock on their own. You can also open them early during the hunt.</p>
        <label htmlFor="h2" className="text-[13px] font-semibold text-gold">Hint 2 · unlocks after {h2} min</label>
        <Field id="h2" maxLength={300} value={hint2} onChange={(e) => setHint2(e.target.value)} placeholder="e.g. It's near something that whistles." />
        <label htmlFor="h3" className="text-[13px] font-semibold text-gold">Hint 3 · unlocks after {h3} min</label>
        <Field id="h3" maxLength={300} value={hint3} onChange={(e) => setHint3(e.target.value)} placeholder="e.g. Top shelf, behind the red mugs." />
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="text-base font-bold">3 · Photo of where you hid the card</h2>
        <p className="text-sm text-cream/80">The last hint. {R} only sees it if you or the host reveal it.</p>
        {state.event.area && <p className="rounded-lg bg-cream/10 px-3 py-2 text-[13px]"><span className="font-semibold text-gold">Allowed area:</span> {state.event.area}</p>}
        <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-cream/30 px-4 font-semibold hover:bg-cream/10">
          <Icon name="camera" size={20} />
          {photo ? `Photo ready: ${photo.name.slice(0, 24)}` : santa.has_spot_photo ? "Replace the photo" : "Take the photo"}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        {santa.has_spot_photo && !photo && <p className="text-[13px] text-cream/70">A photo is already saved.</p>}
      </section>

      {err && <Notice tone="error">{err}</Notice>}
      {saved && <Notice tone="ok">Draft saved. Submit once the card is hidden.</Notice>}
      <Button disabled={!!busy}>{busy === "submit" ? "Saving…" : submitted ? "Save changes" : "Card is hidden · submit"}</Button>
      {!submitted && (
        <Button type="button" variant="ghost" disabled={!!busy} onClick={() => save(false)}>{busy === "draft" ? "Saving…" : "Save draft"}</Button>
      )}
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
    </form>
  );
}
