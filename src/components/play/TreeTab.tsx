"use client";

import { useState } from "react";
import { num } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { checkinPhotoUrl, errorText, supabase } from "@/lib/supabase";
import { Celebrate } from "@/components/Festive";
import { Scanner, codeFromScan } from "@/components/Scanner";
import { PrivateCode } from "./GiftTab";
import type { MyState, Tab, WallData } from "@/lib/types";
import { Button, Eyebrow, Field, Icon, Notice } from "@/components/ui";

export function TreeTab({ state, wall, refresh, initialCode, go }: {
  state: MyState; wall: WallData | null; refresh: () => Promise<void>; initialCode?: string; go: (t: Tab) => void;
}) {
  const { hunter, me } = state;

  if (hunter?.checked_in_at) return <Done state={state} refresh={refresh} go={go} />;
  if (state.event.phase === "ended") return (
    <>
      <div>
        <Eyebrow>The tree</Eyebrow>
        <h1 className="font-serif text-3xl font-bold">The event has ended</h1>
      </div>
      <Notice>Check-in is closed. Ask the host if you need help.</Notice>
      <PhotoGrid wall={wall} />
    </>
  );
  if (hunter?.found_at) return <CheckIn initialCode={initialCode} refresh={refresh} myNumber={me?.number ?? null} privateCode={hunter.private_code} />;

  const total = wall?.total ?? 0;
  const claimed = wall?.checked_in ?? 0;
  return (
    <>
      <div>
        <Eyebrow>The tree</Eyebrow>
        <h1 className="font-serif text-3xl font-bold">Claim your gift here</h1>
      </div>
      <p className="text-cream/80">Gifts wait under the tree. Find your QR card first: it gives you the private code that marks your gift.</p>
      {initialCode && <Notice>Find and scan your QR card first, then scan the tree code again.</Notice>}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-sm"><span>Gifts claimed</span><strong className="text-gold">{claimed} / {total}</strong></div>
        <div className="h-3 overflow-hidden rounded-full bg-cream/10">
          <div className="h-full rounded-full bg-gold transition-all" style={{ width: total ? `${(claimed / total) * 100}%` : "0%" }} />
        </div>
      </div>
      <PhotoGrid wall={wall} />
    </>
  );
}

function CheckIn({ initialCode, refresh, myNumber, privateCode }: { initialCode?: string; refresh: () => Promise<void>; myNumber: number | null; privateCode: string | null }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [camera, setCamera] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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
      const { error } = await sb.rpc("check_in", { p_code: code, p_photo_path: path });
      if (error) throw error;
      await refresh();
    } catch (e2) {
      setErr(errorText(e2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <Eyebrow>Claim gift {num(myNumber)}</Eyebrow>
        <h1 className="font-serif text-3xl font-bold">Check in at the tree</h1>
      </div>

      <Step n={1} done={/^[0-9A-F]{8}$/.test(code.trim())} title="Scan the tree code">
        <p className="text-sm">{initialCode
          ? "Tree code captured. If it expires while you take your photo, scan the big screen again."
          : "Scan the QR on the big screen by the tree, or type the code shown under it."}</p>
        {camera ? (
          <Scanner hint="Point at the big screen" onResult={(text) => { setCode(codeFromScan(text, "c")); setCamera(false); }} />
        ) : (
          <button type="button" onClick={() => setCamera(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-cream/30 px-4 font-semibold hover:bg-cream/10">
            <Icon name="qr" size={20} /> Scan the big screen
          </button>
        )}
        <label htmlFor="treecode" className="sr-only">Tree code</label>
        <Field id="treecode" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="8-character code"
          maxLength={8} className="text-center tracking-[0.25em]" autoCapitalize="characters" />
      </Step>

      <Step n={2} done={false} title="Pick up your gift">
        <p className="text-sm">Find the gift under the tree with this code on its sticky note.</p>
        <PrivateCode code={privateCode} />
      </Step>

      <Step n={3} done={!!photo} title="Snap your check-in photo">
        <p className="text-sm">You, the gift, the tree. It goes on the photo wall.</p>
        <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-cream/30 px-4 font-semibold hover:bg-cream/10">
          <Icon name="camera" size={20} /> {photo ? "Retake photo" : "Open camera"}
          <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        </label>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- local preview blob
          <img src={preview} alt="Your check-in photo" className="max-h-56 w-full rounded-xl object-cover" />
        )}
      </Step>

      {err && <Notice tone="error">{err}</Notice>}
      <Button disabled={busy || !/^[0-9A-F]{8}$/.test(code.trim())}>{busy ? "Checking in…" : "Check in"}</Button>
      {!photo && <p className="-mt-2 text-center text-[13px] text-cream/70">No camera handy? You can check in without a photo.</p>}
    </form>
  );
}

function Step({ n, done, title, children }: { n: number; done: boolean; title: string; children: React.ReactNode }) {
  return (
    <section className="flex gap-3 border-t border-cream/15 pt-4">
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-gold text-[#1b140a]" : "bg-berry text-white"}`}>
        {done ? <Icon name="check" size={18} stroke={3} /> : n}
      </span>
      <div className="flex flex-1 flex-col gap-2.5">
        <p className="font-bold">{title}</p>
        {children}
      </div>
    </section>
  );
}

function Done({ state, refresh, go }: { state: MyState; refresh: () => Promise<void>; go: (t: Tab) => void }) {
  const [thanks, setThanks] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const sent = state.hunter?.thanks;
  // Celebrate a fresh check-in, not every later visit to this tab.
  const [fresh] = useState(() => Date.now() - new Date(state.hunter!.checked_in_at!).getTime() < 15000);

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
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-berry text-white"><Icon name="check" size={32} stroke={2.5} /></div>
        <h1 className="font-serif text-3xl font-bold">Checked in!</h1>
        <p className="max-w-xs text-cream/80">Gift {num(state.me?.number)} is officially yours and your check-in is on the wall. Who sent it stays a Christmas secret.</p>
      </div>
      {sent ? (
        <Notice tone="ok">Thank-you sent. Your Santa will only ever know it came from Hunter {num(state.me?.number)}.</Notice>
      ) : (
        <section className="border-t border-cream/15 pt-4">
          <form onSubmit={send} className="flex flex-col gap-2.5">
            <label htmlFor="ty" className="font-bold">Thank your Secret Santa, anonymously</label>
            <p className="text-[13px] text-cream/70">It arrives in their chat as a note from Hunter {num(state.me?.number)}. No names.</p>
            <Field id="ty" maxLength={300} value={thanks} onChange={(e) => setThanks(e.target.value)} placeholder="That riddle got me good!" />
            {err && <p role="alert" className="text-sm font-semibold text-[#ffc2cc]">{err}</p>}
            <Button disabled={!thanks.trim()}>Send thanks</Button>
          </form>
        </section>
      )}
      {state.santa && !state.santa.checked_in_at && (
        <Button variant="ghost" onClick={() => go("hide")}>Check on Hunter {num(state.santa.recipient_number)}</Button>
      )}
    </>
  );
}

function PhotoGrid({ wall }: { wall: WallData | null }) {
  if (!wall || wall.recent.length === 0) return <p className="text-sm text-cream/75">Each check-in lights up the big screen by the tree.</p>;
  return (
    <div className="grid grid-cols-3 gap-2">
      {wall.recent.map((r) => {
        const url = checkinPhotoUrl(r.photo);
        return (
          <figure key={r.number} className="flex flex-col gap-1 rounded-md bg-cream p-1.5 pb-1 text-center text-sticky-ink">
            {url ? (
              // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL
              <img src={url} alt={`${r.name} at the tree`} className="aspect-square w-full rounded object-cover" />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded bg-pine-light text-cream"><Icon name="gift" size={32} /></div>
            )}
            <figcaption className="font-hand text-lg leading-none">{r.name.split(" ")[0]} · {num(r.number)}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}
