"use client";

import { useState } from "react";
import { ArrowRight, Camera, Check, Gift, Heart, ImageIcon, KeyRound, Lock, QrCode, ScanLine, Send, Sparkles, StickyNote, TreePine } from "lucide-react";
import { num } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { checkinPhotoUrl, errorText, giftPhotoUrl, supabase } from "@/lib/supabase";
import { PhotoViewer } from "@/components/PhotoViewer";
import { Celebrate } from "@/components/Festive";
import { PrivateCode } from "./GiftTab";
import { WishTree } from "./WishTree";
import type { MyState, Tab, WallData } from "@/lib/types";
import { Button, Field, Notice } from "@/components/ui";

export function TreeTab({ state, wall, refresh, go }: {
  state: MyState; wall: WallData | null; refresh: () => Promise<void>; go: (t: Tab) => void;
}) {
  const { hunter, me } = state;

  if (hunter?.checked_in_at) return <Done state={state} wall={wall} refresh={refresh} go={go} />;
  if (state.event.phase === "ended") return (
    <>
      <TreeHero title="The event has ended" />
      <p className="flex items-center justify-center gap-2 rounded-full bg-cream/10 px-4 py-2 text-sm font-semibold">
        <Lock size={16} aria-hidden="true" /> Check-in is closed. Ask the host if you need help.
      </p>
      <WishTree wall={wall} />
      <PhotoGrid wall={wall} eventName={state.event.name} />
    </>
  );
  if (hunter?.found_at) return <CheckIn wall={wall} eventName={state.event.name} refresh={refresh} myNumber={me?.number ?? null} privateCode={hunter.private_code} />;

  const total = wall?.total ?? 0;
  const claimed = wall?.checked_in ?? 0;
  const route = [
    { icon: QrCode, text: "Find the public QR code" },
    { icon: StickyNote, text: "Get your private code" },
    { icon: Gift, text: "Find your gift here" },
  ];
  return (
    <>
      <TreeHero title="Claim your gift here" />
      <ol className="flex items-start justify-between gap-1" aria-label="How to claim">
        {route.map(({ icon: Icon, text }, i) => (
          <li key={text} className="flex flex-1 items-start">
            <span className="flex flex-1 flex-col items-center gap-1.5 text-center">
              <span className={`flex h-12 w-12 items-center justify-center rounded-full ${i === 0 ? "glow bg-gold text-[#1b140a]" : "bg-cream/10 text-gold"}`}>
                <Icon size={22} aria-hidden="true" />
              </span>
              <span className="text-[12px] font-semibold leading-tight">{text}</span>
            </span>
            {i < route.length - 1 && <ArrowRight size={16} className="mt-4 shrink-0 text-cream/40" aria-hidden="true" />}
          </li>
        ))}
      </ol>
      {state.event.phase === "hunting" && (
        <Button variant="gold" onClick={() => go("gift")}><ScanLine size={18} aria-hidden="true" /> Go find my public QR code</Button>
      )}
      <div className="flex flex-col gap-2 rounded-2xl bg-pine-dark/70 p-4">
        <p className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-1.5 font-semibold"><Gift size={16} className="text-gold" aria-hidden="true" /> Gifts claimed</span>
          <strong className="font-serif text-xl tabular-nums text-gold">{claimed} / {total}</strong>
        </p>
        <div className="h-2.5 overflow-hidden rounded-full bg-cream/10">
          <div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: total ? `${(claimed / total) * 100}%` : "0%" }} />
        </div>
      </div>
      {state.event.phase !== "setup" && <WishTree wall={wall} />}
      <PhotoGrid wall={wall} eventName={state.event.name} />
    </>
  );
}

/** Twinkling tree with gifts underneath. */
function TreeHero({ title }: { title: string }) {
  return (
    <header className="flex flex-col items-center gap-2 text-center">
      <span className="relative flex items-end" aria-hidden="true">
        <Sparkles size={18} className="sparkle absolute left-5 top-1 text-gold" />
        <Sparkles size={14} className="sparkle absolute right-8 top-9 text-gold" style={{ animationDelay: "0.6s" }} />
        <TreePine size={92} strokeWidth={1.3} className="text-[#3fa877]" />
        <Gift size={30} className="bob -ml-5 text-berry" />
        <Gift size={24} className="bob -ml-1 text-gold" style={{ animationDelay: "0.5s" }} />
      </span>
      <h1 className="font-serif text-3xl font-bold">{title}</h1>
    </header>
  );
}

function CheckIn({ wall, eventName, refresh, myNumber, privateCode }: {
  wall: WallData | null; eventName: string; refresh: () => Promise<void>; myNumber: number | null; privateCode: string | null;
}) {
  const [code, setCode] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const typed = code.replace(/\s/g, "").toUpperCase();
  const codeOk = !!privateCode && typed === privateCode;
  const wrong = typed.length >= 5 && !codeOk;

  function pick(f: File | null) {
    setPhoto(f);
    setUploaded(null);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const sb = supabase();
      let path = uploaded;
      if (photo && !path) {
        const { data: u } = await sb.auth.getUser();
        path = `${u.user!.id}/${crypto.randomUUID()}.jpg`;
        const up = await sb.storage.from("checkins").upload(path, await compressImage(photo), { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        setUploaded(path);
      }
      const { error } = await sb.rpc("check_in", { p_code: typed, p_photo_path: path });
      if (error) throw error;
      await refresh();
    } catch (e2) {
      setErr(errorText(e2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <header className="flex items-center gap-4">
          <span className="bob flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gold text-[#1b140a] shadow-lg"><TreePine size={32} aria-hidden="true" /></span>
          <div>
            <p className="text-sm font-semibold text-gold">Claim gift <span className="secret">{num(myNumber)}</span></p>
            <h1 className="font-serif text-3xl font-bold leading-tight">Check in at the tree</h1>
          </div>
        </header>

        <Step n={1} done={codeOk} icon={Gift} title="Find your gift">
          <p className="text-[13px] text-cream/70">Find the gift with this private code at the tree.</p>
          <PrivateCode code={privateCode} />
        </Step>

        <Step n={2} done={codeOk} icon={KeyRound} title="Type the private code in">
          <div className={`sticky-note -rotate-1 px-4 pb-3 pt-5 ${wrong ? "wiggle" : ""}`}>
            <label htmlFor="giftcode" className="mb-1 block text-center text-[11px] font-bold uppercase tracking-widest text-[#6b5a10]">Code on the sticky note</label>
            <input id="giftcode" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(null); }} maxLength={8}
              autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="·····"
              className="w-full bg-transparent text-center font-mono text-4xl font-bold tracking-[0.3em] text-sticky-ink placeholder:text-sticky-ink/40 focus-visible:outline-none" />
          </div>
          {codeOk && <p className="pop flex items-center justify-center gap-1.5 text-sm font-semibold text-gold"><Check size={16} aria-hidden="true" /> That&apos;s your gift!</p>}
          {wrong && <p role="alert" className="text-center text-sm font-semibold text-[#ffc2cc]">Not a match. Is this the right gift?</p>}
        </Step>

        <Step n={3} done={!!photo} icon={Camera} title="Snap a photo">
          <label className="relative flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-cream/30 px-4 py-5 font-semibold hover:bg-cream/5">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview blob
              <img src={preview} alt="Your check-in photo" className="pop max-h-56 w-full rounded-xl object-cover" />
            ) : (
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream/10 text-gold"><Camera size={26} aria-hidden="true" /></span>
            )}
            <span>{photo ? "Retake" : "You, the gift, the tree"}</span>
            <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          </label>
          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-cream/30 px-4 py-2.5 text-sm font-semibold hover:bg-cream/5 focus-within:ring-2 focus-within:ring-gold">
            <ImageIcon size={18} className="text-gold" aria-hidden="true" /> Choose from gallery
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          </label>
          <p className="text-center text-[12px] text-cream/60">It goes on the big screen. No camera? You can skip it.</p>
        </Step>

        {err && <Notice tone="error">{err}</Notice>}
        <Button disabled={busy || !codeOk} className={codeOk ? "glow" : ""}>
          <Sparkles size={18} aria-hidden="true" /> {busy ? "Checking in…" : "Check in"}
        </Button>
      </form>
      <PhotoGrid wall={wall} eventName={eventName} />
    </>
  );
}

function Step({ n, done, icon: Icon, title, children }: { n: number; done: boolean; icon: typeof Gift; title: string; children: React.ReactNode }) {
  return (
    <section className={`flex flex-col gap-3 rounded-2xl p-4 transition-colors ${done ? "bg-gold/10" : "bg-pine-dark/70"}`}>
      <h2 className="flex items-center gap-2.5 font-bold">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-gold text-[#1b140a]" : "bg-berry text-white"}`}>
          {done ? <Check key="y" size={17} strokeWidth={3} className="pop" aria-hidden="true" /> : n}
        </span>
        <Icon size={18} className="text-gold" aria-hidden="true" /> {title}
        {done && <span className="sr-only">(done)</span>}
      </h2>
      {children}
    </section>
  );
}

function Done({ state, wall, refresh, go }: { state: MyState; wall: WallData | null; refresh: () => Promise<void>; go: (t: Tab) => void }) {
  const [thanks, setThanks] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const sent = state.hunter?.thanks;
  // Celebrate a fresh check-in, not every later visit to this tab.
  const [fresh] = useState(() => Date.now() - new Date(state.hunter!.checked_in_at!).getTime() < 15000);
  const N = num(state.me?.number);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase().rpc("send_thanks", { p_body: thanks });
    if (error) setErr(errorText(error));
    else await refresh();
  }

  return (
    <>
      {fresh && <Celebrate />}
      <div className="pop flex flex-col items-center gap-3 pt-2 text-center">
        <span className="glow flex h-20 w-20 items-center justify-center rounded-full bg-berry text-white shadow-lg"><Check size={40} strokeWidth={2.5} aria-hidden="true" /></span>
        <h1 className="font-serif text-3xl font-bold">Gift <span className="secret">{N}</span> is yours!</h1>
        <p className="flex flex-wrap justify-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1.5 font-semibold"><Camera size={14} className="text-gold" aria-hidden="true" /> On the photo wall</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1.5 font-semibold"><Lock size={14} className="text-gold" aria-hidden="true" /> Sender stays secret</span>
        </p>
      </div>
      {sent ? (
        <div className="pop flex items-start gap-3 rounded-2xl bg-gold/15 p-4">
          <Heart size={22} className="bob mt-0.5 shrink-0 fill-berry text-berry" aria-hidden="true" />
          <p><span className="block text-[13px] font-semibold text-gold">Thank-you sent</span><span className="font-hand text-2xl leading-tight">&ldquo;{sent}&rdquo;</span></p>
        </div>
      ) : (
        <form onSubmit={send} className="flex flex-col gap-2.5 rounded-2xl bg-cream/5 p-4">
          <label htmlFor="ty" className="flex items-center gap-2 font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-berry/80 text-white"><Heart size={16} className="bob" aria-hidden="true" /></span>
            Thank your Santa
          </label>
          <p className="text-[13px] text-cream/70">Arrives as a note from &quot;Hunter {N}&quot;. No names.</p>
          <Field id="ty" maxLength={300} value={thanks} onChange={(e) => setThanks(e.target.value)} placeholder="That riddle got me good!" />
          {err && <p role="alert" className="text-sm font-semibold text-[#ffc2cc]">{err}</p>}
          <Button disabled={!thanks.trim()}><Send size={18} aria-hidden="true" /> Send thanks</Button>
        </form>
      )}
      {state.santa && !state.santa.checked_in_at && (
        <Button variant="ghost" onClick={() => go("hide")}>Check on Hunter <span className="secret">{num(state.santa.recipient_number)}</span> <ArrowRight size={18} aria-hidden="true" /></Button>
      )}
      <UnboxPhotos wall={wall} refresh={refresh} />
      <MyPhotos wall={wall} eventName={state.event.name} />
      <WishTree wall={wall} />
      <PhotoGrid wall={wall} eventName={state.event.name} />
    </>
  );
}

type WallItem = { key: string; name: string; mine: boolean; url: string | null; caption: string };

/** Polaroid wall: tap a photo to see it big, download it, or dress up your own. */
function Polaroids({ title, icon: Icon, items, empty, eventName }: {
  title: string; icon: typeof Camera; items: WallItem[]; empty: string; eventName: string;
}) {
  const [open, setOpen] = useState<WallItem | null>(null);
  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <h2 className="flex items-center gap-2 font-bold"><Icon size={18} className="text-gold" aria-hidden="true" /> {title}
        {items.length > 0 && <span className="ml-auto rounded-full bg-cream/10 px-2.5 py-0.5 text-[13px] font-semibold tabular-nums text-cream/80">{items.length}</span>}
      </h2>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-cream/70"><Camera size={16} aria-hidden="true" /> {empty}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          {items.map((r, i) => (
            <button key={r.key} type="button" disabled={!r.url} onClick={() => setOpen(r)} aria-label={r.mine ? `Open your photo: ${r.caption}` : `Open ${r.name}'s photo`}
              className="pop flex flex-col gap-1 rounded-md bg-cream p-1.5 pb-1 text-center text-sticky-ink shadow-lg"
              style={{ rotate: `${[-3, 2, -1.5, 2.5, -2, 1][i % 6]}deg`, animationDelay: `${Math.min(i, 12) * 0.06}s`, animationFillMode: "both" }}>
              {r.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL
                <img src={r.url} alt="" loading="lazy" decoding="async" className="aspect-square w-full rounded object-cover" />
              ) : (
                <span className="flex aspect-square w-full items-center justify-center rounded bg-pine-light text-cream"><Gift size={30} aria-hidden="true" /></span>
              )}
              <span className="font-hand text-lg leading-none">{r.caption}</span>
            </button>
          ))}
        </div>
      )}
      {open?.url && (
        <PhotoViewer url={open.url} label={`${open.name}'s photo`} mine={open.mine} eventName={eventName}
          name={open.name.split(" ")[0]} onClose={() => setOpen(null)} />
      )}
    </section>
  );
}

function wallItems(wall: WallData): { checkins: WallItem[]; gifts: WallItem[] } {
  const caption = (r: { name: string; mine: boolean }) => (r.mine ? "You" : r.name.split(" ")[0]);
  return {
    checkins: wall.recent.map((r) => ({ key: `c${r.name}-${r.checked_in_at}`, name: r.name, mine: r.mine, url: checkinPhotoUrl(r.photo), caption: caption(r) })),
    gifts: (wall.gift_photos ?? []).map((g) => ({ key: `g${g.id}`, name: g.name, mine: g.mine, url: giftPhotoUrl(g.photo), caption: caption(g) })),
  };
}

/**
 * Everything this player put on the walls: their check-in photo and their unboxing photos.
 * The hiding-spot photo stays on the Hide tab, so showing this screen around spoils nothing.
 */
function MyPhotos({ wall, eventName }: { wall: WallData | null; eventName: string }) {
  if (!wall) return null;
  const { checkins, gifts } = wallItems(wall);
  const mine = [
    ...checkins.filter((c) => c.mine && c.url).map((c) => ({ ...c, caption: "At the tree" })),
    ...gifts.filter((g) => g.mine).map((g) => ({ ...g, caption: "Unboxed" })),
  ];
  return <Polaroids title="My photos" icon={ImageIcon} items={mine} empty="Photos you upload will show up here." eventName={eventName} />;
}

/** The check-in wall and the unboxing (gift) wall, kept apart. Every photo, newest first. */
function PhotoGrid({ wall, eventName }: { wall: WallData | null; eventName: string }) {
  if (!wall) return null;
  const { checkins, gifts } = wallItems(wall);
  return (
    <>
      <Polaroids title="Check-in wall" icon={TreePine} items={checkins} empty="Check-in photos will pop up here." eventName={eventName} />
      <Polaroids title="Gift photo wall" icon={Gift} items={gifts} empty="Unboxing photos will pop up here." eventName={eventName} />
    </>
  );
}

/** After checking in: add unboxing photos to the gift photo wall. */
function UnboxPhotos({ wall, refresh }: { wall: WallData | null; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const mine = (wall?.gift_photos ?? []).filter((g) => g.mine).length;

  async function upload(files: FileList | null) {
    const list = Array.from(files ?? []).slice(0, Math.max(0, 10 - mine));
    if (!list.length) return;
    setMsg(null);
    const sb = supabase();
    const { data: u } = await sb.auth.getUser();
    let ok = 0;
    const failed: string[] = [];
    for (let i = 0; i < list.length; i++) {
      setBusy({ done: i, total: list.length });
      try {
        const path = `${u.user!.id}/${crypto.randomUUID()}.jpg`;
        const up = await sb.storage.from("gifts").upload(path, await compressImage(list[i]), { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        const { error } = await sb.rpc("add_gift_photo", { p_path: path });
        if (error) throw error;
        ok++;
      } catch (e) {
        failed.push(`${list[i].name} (${errorText(e)})`);
      }
    }
    setBusy(null);
    setMsg({ ok: failed.length === 0, text: `${ok} photo${ok === 1 ? "" : "s"} added to the gift photo wall.${failed.length ? ` Couldn't add: ${failed.join(", ")}` : ""}` });
    await refresh();
  }

  return (
    <section className="flex flex-col gap-2.5 rounded-2xl bg-cream/5 p-4">
      <h2 className="flex items-center gap-2 font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold/20 text-gold"><Gift size={16} className="bob" aria-hidden="true" /></span>
        Unbox it and share!
      </h2>
      <p className="text-[13px] text-cream/70">Open your gift, snap a few photos. They go on the gift photo wall ({mine}/10 added).</p>
      <label className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-cream/30 px-4 font-semibold hover:bg-cream/10 ${busy || mine >= 10 ? "pointer-events-none opacity-50" : ""}`}>
        <Camera size={20} aria-hidden="true" /> {busy ? `Uploading ${busy.done + 1} of ${busy.total}…` : mine >= 10 ? "That's 10 photos" : "Add unboxing photos"}
        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
      </label>
      {msg && <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-gold" : "text-[#ffc2cc]"}`}>{msg.text}</p>}
    </section>
  );
}
