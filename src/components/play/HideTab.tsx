"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Camera, Check, Clock, EyeOff, Gift, Heart, Hourglass, ImageIcon, LifeBuoy, Lightbulb, MapPin, MessageCircle, Pencil, Printer,
  QrCode, Send, Sparkles, StickyNote, TreePine,
} from "lucide-react";
import { clock, num } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { errorText, supabase } from "@/lib/supabase";
import type { MyState } from "@/lib/types";
import { Chat } from "@/components/Chat";
import { Button, Field, Notice } from "@/components/ui";
import { Chip, HintLadder, HuntTrack, SectionTitle } from "./Bits";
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
      <header className="flex items-center gap-4">
        <span className="bob flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-berry shadow-lg">
          <span className="text-[10px] font-bold uppercase tracking-widest text-white/80">For</span>
          <span className="secret font-serif text-3xl font-bold leading-none text-white">{R}</span>
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm text-gold"><EyeOff size={15} aria-hidden="true" /> They never see your name</p>
          <h1 className="font-serif text-3xl font-bold leading-tight">{submitted ? <>Help <span className="secret">{R}</span> find it</> : "Your Santa job"}</h1>
        </div>
      </header>

      <section className="relative rounded-2xl bg-cream/5 p-4 pl-14" aria-label={`${R}'s wish`}>
        <span className="absolute left-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-berry/80 text-white">
          <Heart size={16} className="fill-white" aria-hidden="true" />
        </span>
        <p className="text-[13px] font-semibold text-gold"><span className="secret">{R}</span> wishes for…</p>
        <p className="mt-0.5 whitespace-pre-wrap break-words font-hand text-2xl leading-tight">
          {santa.recipient_wish ?? (phase === "hiding" ? "No wish yet. Check back before you shop!" : "No wish. Surprise them!")}
        </p>
      </section>

      <Codes santa={santa} R={R} />

      {phase === "setup" ? null : showForm ? (
        <HideForm state={state} refresh={refresh} onSaved={async () => { setEditing(false); await refresh(); }} onCancel={submitted ? () => setEditing(false) : undefined} />
      ) : (
        <>
          <HunterCard state={state} now={now} refresh={refresh} />
          <section className="flex flex-col gap-2">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-cream/70"><StickyNote size={15} aria-hidden="true" /> Your riddle</p>
            <div className="sticky-note sway px-5 pb-5 pt-6">
              <p className="font-hand text-2xl leading-tight">{santa.note}</p>
            </div>
          </section>
          {canEdit && <Button variant="ghost" onClick={() => setEditing(true)}><Pencil size={17} aria-hidden="true" /> Edit clues</Button>}
          {santa.thanks && (
            <div className="pop flex items-start gap-3 rounded-2xl bg-gold/15 p-4">
              <Heart size={22} className="bob mt-0.5 shrink-0 fill-berry text-berry" aria-hidden="true" />
              <p><span className="block text-[13px] font-semibold text-gold">{R} says thank you</span><span className="font-hand text-2xl leading-tight">&ldquo;{santa.thanks}&rdquo;</span></p>
            </div>
          )}
        </>
      )}

      {(phase === "hunting" || phase === "ended") && (
        <section className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold"><MessageCircle size={18} className="text-gold" aria-hidden="true" /> Chat with <span className="secret">{R}</span></h2>
          <p className="-mt-2 text-[13px] text-cream/70">You&apos;re &quot;Secret Santa&quot; to them. Tap Hot / Warm / Cold for quick clues.</p>
          <Chat threadId={santa.thread_id} as="santa" otherLabel={`Hunter ${R}`} meLabel="You · as Secret Santa"
            enabled={phase === "hunting"} disabledText="Chat is closed." onSeen={onSeen} />
        </section>
      )}
    </>
  );
}

/** The two codes, drawn like the real things: a QR card to hide and a sticky note for the gift. */
function Codes({ santa, R }: { santa: NonNullable<MyState["santa"]>; R: string }) {
  return (
    <section className="flex flex-col gap-3" aria-label="Your two codes">
      <div className="grid grid-cols-2 gap-3">
        <figure className="flex flex-col items-center gap-2">
          <div className="sway flex w-full max-w-[140px] flex-col items-center gap-0.5 rounded-lg border-2 border-dashed border-berry bg-white px-2 py-2.5 text-ink shadow-lg">
            <span className="secret font-serif text-xl font-bold leading-none text-pine">{R}</span>
            <QrCode size={44} strokeWidth={1.4} aria-hidden="true" />
            <span className="font-mono text-[12px] font-bold">{santa.tag_code}</span>
          </div>
          <figcaption className="flex items-center gap-1 text-center text-[13px] font-semibold"><EyeOff size={14} className="text-gold" aria-hidden="true" /> Hide this card</figcaption>
        </figure>
        <figure className="flex flex-col items-center gap-2">
          <div className="sticky-note flex w-full max-w-[140px] -rotate-2 flex-col items-center px-2 pb-3 pt-5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#6b5a10]">Private code</span>
            <span className="font-mono text-2xl font-bold tracking-[0.12em]">{santa.private_code}</span>
          </div>
          <figcaption className="flex items-center gap-1 text-center text-[13px] font-semibold"><Gift size={14} className="text-gold" aria-hidden="true" /> Write it, stick on gift</figcaption>
        </figure>
      </div>
      <p className="flex flex-wrap justify-center gap-1.5">
        <Chip icon={TreePine}>Gift goes under the tree</Chip>
        <Link href="/play/tag" className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-2.5 py-1 text-[13px] font-semibold text-gold underline-offset-2 hover:underline">
          <Printer size={14} aria-hidden="true" /> Lost the card?
        </Link>
      </p>
    </section>
  );
}

/** How my hunter is doing, and the buttons to help them. */
function HunterCard({ state, now, refresh }: { state: MyState; now: number; refresh: () => Promise<void> }) {
  const s = state.santa!;
  const R = num(s.recipient_number);
  const phase = state.event.phase;
  const start = state.event.hunt_started_at ? new Date(state.event.hunt_started_at).getTime() : now;
  const status = phase === "hiding" ? "Clues locked in. Waiting for the hunt."
    : s.checked_in_at ? "Gift claimed! Nice work, Santa."
    : s.found_at ? "Card found! Heading to the tree."
    : `Searching for ${clock((now - start) / 1000)}`;

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-pine-dark/70 p-4" aria-label={`Hunter ${R}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-bold">Hunter <span className="secret">{R}</span></p>
        {phase === "hunting" && !s.found_at ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-cream/80">
            <span className="live-dot h-2 w-2 rounded-full bg-berry" aria-hidden="true" /> {clock((now - start) / 1000)}
          </span>
        ) : phase === "hiding" ? (
          <Hourglass size={18} className="spin-slow text-gold" aria-label="Waiting" />
        ) : null}
      </div>
      <HuntTrack started={phase !== "hiding"} found={!!s.found_at} claimed={!!s.checked_in_at} />
      <p className="text-center text-[13px] text-cream/75">{status}</p>
      {phase === "hunting" && !s.found_at && (
        <>
          <div className="border-t border-cream/10 pt-3">
            <p className="mb-3 text-center text-[13px] font-semibold text-cream/70">What {R} can see</p>
            <HintLadder level={s.hunter_level} />
          </div>
          <UnlockNext level={s.hunter_level} refresh={refresh} />
        </>
      )}
    </section>
  );
}

function UnlockNext({ level, refresh }: { level: number; refresh: () => Promise<void> }) {
  const [msg, setMsg] = useState<string | null>(null);
  if (level >= 4) return <p className="flex items-center justify-center gap-1.5 text-sm text-gold"><Sparkles size={16} aria-hidden="true" /> Everything is open to them</p>;
  async function call(fn: "santa_rescue" | "santa_unlock_next") {
    const { error } = await supabase().rpc(fn);
    setMsg(error ? errorText(error) : null);
    await refresh();
  }
  return (
    <>
      <Button onClick={() => call("santa_rescue")}>
        <LifeBuoy size={18} aria-hidden="true" /> Rescue: show them the photo now
      </Button>
      {level < 3 && (
        <Button variant="ghost" onClick={() => call("santa_unlock_next")}>
          <Lightbulb size={18} aria-hidden="true" /> Just give hint {level + 1}
        </Button>
      )}
      {msg && <Notice tone="error">{msg}</Notice>}
    </>
  );
}

function HideForm({ state, refresh, onSaved, onCancel }: { state: MyState; refresh: () => Promise<void>; onSaved: () => void; onCancel?: () => void }) {
  const santa = state.santa!;
  const R = num(santa.recipient_number);
  const submitted = !!santa.hidden_at;
  const [note, setNote] = useState(santa.note ?? "");
  const [hint2, setHint2] = useState(santa.hint2 ?? "");
  const [hint3, setHint3] = useState(santa.hint3 ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<"draft" | "submit" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const h2 = state.event.hint2_after_min ?? 15;
  const h3 = state.event.hint3_after_min ?? 30;
  const hasPhoto = !!photo || santa.has_spot_photo;
  const parts = [
    { label: "Riddle", done: !!note.trim() },
    { label: "Hint 2", done: !!hint2.trim() },
    { label: "Hint 3", done: !!hint3.trim() },
    { label: "Photo", done: hasPhoto },
  ];
  const ready = parts.filter((p) => p.done).length;

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- preview of the picked file */
    if (!photo) return setPreview(null);
    const url = URL.createObjectURL(photo);
    setPreview(url);
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function save(submit: boolean) {
    const missing = parts.filter((p) => !p.done).map((p) => p.label.toLowerCase());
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
      <div className="flex flex-col gap-2.5 rounded-2xl bg-pine-dark/70 p-4">
        <div className="flex items-baseline justify-between">
          <p className="font-bold">Clues for <span className="secret">{R}</span></p>
          <span className="text-sm font-semibold tabular-nums text-gold">{ready} / 4 ready</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-cream/10">
          <div className="h-full rounded-full bg-gold transition-all duration-500" style={{ width: `${(ready / 4) * 100}%` }} />
        </div>
        <ul className="flex justify-between">
          {parts.map((p) => (
            <li key={p.label} className={`flex items-center gap-1 text-[12px] font-semibold ${p.done ? "text-gold" : "text-cream/50"}`}>
              {p.done ? <Check key="y" size={14} strokeWidth={3} className="pop" aria-hidden="true" /> : <span className="h-3 w-3 rounded-full border-2 border-current" aria-hidden="true" />}
              {p.label}<span className="sr-only">{p.done ? " ready" : " missing"}</span>
            </li>
          ))}
        </ul>
        {!submitted && <p className="text-[12px] text-cream/60">Save a draft any time. Submit once the card is hidden.</p>}
      </div>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={StickyNote} done={!!note.trim()}>Riddle note</SectionTitle>
        <p className="-mt-1 flex items-center gap-1.5 text-[13px] text-cream/70"><Sparkles size={14} className="text-gold" aria-hidden="true" /> Opens the second the hunt starts. A riddle, not a map.</p>
        <div className="sticky-note -rotate-[1.5deg] px-5 pb-4 pt-6">
          <label htmlFor="note" className="sr-only">Riddle note</label>
          <textarea id="note" rows={4} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="Where the beans live and the mornings begin… look up high."
            className="min-h-32 w-full resize-none bg-transparent font-hand text-[26px] leading-tight text-sticky-ink placeholder:text-sticky-ink/55 focus-visible:outline-none" />
          <p className="text-right font-hand text-xl">— your Secret Santa</p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={Lightbulb} done={!!hint2.trim() && !!hint3.trim()}>Two backup hints</SectionTitle>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="h2" className="flex items-center justify-between text-[13px] font-semibold">Hint 2 <Chip icon={Clock}>after {h2} min</Chip></label>
          <Field id="h2" maxLength={300} value={hint2} onChange={(e) => setHint2(e.target.value)} placeholder="e.g. It's near something that whistles." />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="h3" className="flex items-center justify-between text-[13px] font-semibold">Hint 3 <Chip icon={Clock}>after {h3} min</Chip></label>
          <Field id="h3" maxLength={300} value={hint3} onChange={(e) => setHint3(e.target.value)} placeholder="e.g. Top shelf, behind the red mugs." />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={Camera} done={hasPhoto}>Photo of the hiding spot</SectionTitle>
        <p className="-mt-1 flex items-center gap-1.5 text-[13px] text-cream/70"><Lightbulb size={14} className="text-gold" aria-hidden="true" /> The last hint. {R} only sees it if you or the host reveal it.</p>
        {state.event.area && <p className="flex items-start gap-2 rounded-xl bg-cream/10 px-3 py-2 text-[13px]"><MapPin size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" /> {state.event.area}</p>}
        {state.event.hide_by && <p className="flex items-start gap-2 rounded-xl bg-berry/20 px-3 py-2 text-[13px] font-semibold"><Clock size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" /> Upload the photo by {state.event.hide_by}</p>}
        <label className="relative flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-cream/30 px-4 py-5 font-semibold hover:bg-cream/5">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview blob
            <img src={preview} alt="Your hiding-spot photo" className="pop max-h-48 w-full rounded-xl object-cover" />
          ) : (
            <span className={`flex h-14 w-14 items-center justify-center rounded-full ${santa.has_spot_photo ? "bg-gold text-[#1b140a]" : "bg-cream/10 text-gold"}`}>
              {santa.has_spot_photo ? <ImageIcon size={26} aria-hidden="true" /> : <Camera size={26} aria-hidden="true" />}
            </span>
          )}
          <span>{photo ? "Retake" : santa.has_spot_photo ? "Photo saved · tap to replace" : "Take the photo"}</span>
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-cream/30 px-4 py-2.5 text-sm font-semibold hover:bg-cream/5 focus-within:ring-2 focus-within:ring-gold">
          <ImageIcon size={18} className="text-gold" aria-hidden="true" /> Choose from gallery
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
      </section>

      {err && <Notice tone="error">{err}</Notice>}
      {saved && <p role="status" className="pop flex items-center justify-center gap-2 rounded-lg bg-gold/15 px-4 py-3 text-sm font-semibold"><Check size={16} aria-hidden="true" /> Draft saved</p>}
      <Button disabled={!!busy} className={ready === 4 && !submitted ? "glow" : ""}>
        <Send size={18} aria-hidden="true" /> {busy === "submit" ? "Saving…" : submitted ? "Save changes" : "Card is hidden · submit"}
      </Button>
      {!submitted && (
        <Button type="button" variant="ghost" disabled={!!busy} onClick={() => save(false)}>{busy === "draft" ? "Saving…" : "Save draft"}</Button>
      )}
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
    </form>
  );
}
