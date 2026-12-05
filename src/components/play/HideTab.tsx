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

/** My job as Santa. The hunter is only ever a number. */
export function HideTab({ state, now, refresh }: { state: MyState; now: number; refresh: () => Promise<void> }) {
  const { santa, event } = state;
  const phase = event.phase;
  const [editing, setEditing] = useState(false);

  if (!santa) return <Locked title="No Santa job yet" body="After the draw you'll get a number to buy and hide a gift for." />;
  const R = num(santa.recipient_number);
  const canEdit = phase === "hiding" || phase === "hunting";
  const showForm = canEdit && (!santa.hidden_at || editing);

  return (
    <>
      <div>
        <Eyebrow>You send to {R} · your name stays hidden</Eyebrow>
        <h1 className="font-serif text-3xl font-bold">{santa.hidden_at ? `Help ${R} find it` : `Hide your gift for ${R}`}</h1>
      </div>

      <section className="border-l-2 border-gold pl-3">
        <h2 className="text-[13px] font-semibold text-gold">{R}&apos;s wish</h2>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-snug">
          {santa.recipient_wish ?? (phase === "hiding" ? `${R} hasn't written a wish yet. Check back before you shop.` : "No wish was written. Surprise them!")}
        </p>
      </section>

      <section className="flex items-center gap-3 border-t border-cream/15 pt-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-cream text-pine"><Icon name="qr" size={28} /></div>
        <div className="flex-1">
          <p className="text-lg font-semibold tracking-wide">{R} · {santa.tag_code}</p>
          <p className="text-[13px] leading-snug text-cream/70">Stick this on the gift you bought for {R}. {R} scans it to prove they found the right one.</p>
        </div>
      </section>
      <Link href="/play/tag" className="-mt-2 inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-gold underline">
        <Icon name="print" size={18} /> Print the tag for {R}&apos;s gift
      </Link>

      {phase === "setup" ? null : showForm ? (
        <HideForm state={state} onSaved={async () => { setEditing(false); await refresh(); }} onCancel={santa.hidden_at ? () => setEditing(false) : undefined} />
      ) : (
        <>
          <div className="flex items-center gap-3 border-y border-cream/15 py-3">
            <div className="flex-1">
              <p className="font-bold">Hunter {R}</p>
              <p className="text-[13px] text-cream/75">{hunterStatus(state, now)}</p>
            </div>
            {phase === "hunting" && <span className="text-sm font-semibold text-gold">Hint {santa.hunter_level}/3</span>}
          </div>
          <div className="sticky-note rotate-1 px-5 pb-5 pt-6">
            <p className="font-hand text-2xl leading-tight">{santa.note}</p>
          </div>
          {canEdit && <Button variant="ghost" onClick={() => setEditing(true)}>Edit note and hints</Button>}
          {santa.thanks && <Notice tone="ok">Hunter {R} says: &ldquo;{santa.thanks}&rdquo;</Notice>}
        </>
      )}

      {santa.hidden_at && (phase === "hunting" || phase === "ended") && (
        <>
          <h2 className="mt-2 text-base font-bold">Chat with Hunter {R}</h2>
          <p className="-mt-3 text-[13px] text-cream/75">Both sides stay anonymous: you are &quot;Secret Santa&quot;, they are &quot;Hunter {R}&quot;.</p>
          <Chat threadId={santa.thread_id} as="santa" otherLabel={`Hunter ${R}`} meLabel="You · as Secret Santa"
            enabled={phase === "hunting"} disabledText="Chat is closed." />
        </>
      )}
    </>
  );
}

function hunterStatus(state: MyState, now: number) {
  const s = state.santa!;
  if (state.event.phase === "hiding") return "Waiting for the hunt to start";
  if (s.checked_in_at) return "Found it and checked in at the tree!";
  if (s.found_at) return "Found it! On the way to the tree";
  const start = state.event.hunt_started_at ? new Date(state.event.hunt_started_at).getTime() : now;
  return `Searching for ${clock((now - start) / 1000)}`;
}

function HideForm({ state, onSaved, onCancel }: { state: MyState; onSaved: () => void; onCancel?: () => void }) {
  const santa = state.santa!;
  const R = num(santa.recipient_number);
  const [note, setNote] = useState(santa.note ?? "");
  const [hint2, setHint2] = useState(santa.hint2 ?? "");
  const [hint3, setHint3] = useState(santa.hint3 ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const h2 = state.event.hint2_after_min ?? 15;
  const h3 = state.event.hint3_after_min ?? 30;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return setErr(`Write the sticky note first. It's the only clue ${R} gets at the start.`);
    setBusy(true);
    setErr(null);
    try {
      const sb = supabase();
      let path: string | null = null;
      if (photo) {
        const { data: u } = await sb.auth.getUser();
        path = `${u.user!.id}/${crypto.randomUUID()}.jpg`;
        const blob = await compressImage(photo);
        const up = await sb.storage.from("spots").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
      }
      const { error } = await sb.rpc("save_hide", { p_note: note, p_hint2: hint2, p_hint3: hint3, p_spot_path: path });
      if (error) throw error;
      onSaved();
    } catch (e2) {
      setErr(errorText(e2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-bold">1 · Write the sticky note</h2>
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
        <h2 className="text-base font-bold">2 · Backup hints</h2>
        <p className="text-sm text-cream/80">They unlock on their own, so {R} never gets stuck even if you&apos;re busy hunting.</p>
        <label htmlFor="h2" className="text-[13px] font-semibold text-gold">Unlocks after {h2} min</label>
        <Field id="h2" maxLength={300} value={hint2} onChange={(e) => setHint2(e.target.value)} placeholder="e.g. It's near something that whistles." />
        <label htmlFor="h3" className="text-[13px] font-semibold text-gold">Unlocks after {h3} min</label>
        <Field id="h3" maxLength={300} value={hint3} onChange={(e) => setHint3(e.target.value)} placeholder="e.g. Top shelf, behind the red mugs." />
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="text-base font-bold">3 · Photo of the hiding spot</h2>
        <p className="text-sm text-cream/80">Only the host sees it, to rescue a hunter who is truly stuck.</p>
        <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-cream/30 px-4 font-semibold hover:bg-cream/10">
          <Icon name="camera" size={20} />
          {photo ? `Photo ready: ${photo.name.slice(0, 24)}` : santa.has_spot_photo ? "Replace the photo" : "Add photo"}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        {santa.has_spot_photo && !photo && <p className="text-[13px] text-cream/70">A photo is already saved.</p>}
      </section>

      {err && <Notice tone="error">{err}</Notice>}
      <Button disabled={busy}>{busy ? "Saving…" : santa.hidden_at ? "Save changes" : "Stick it up"}</Button>
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
    </form>
  );
}
