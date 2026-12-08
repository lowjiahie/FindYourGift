"use client";

import { useEffect, useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { num } from "@/lib/format";
import { Button, Icon } from "@/components/ui";

type Rescue = { number: number; name: string; tag_code: string; private_code: string; submitted: boolean; note: string | null; hint2: string | null; hint3: string | null; has_spot_photo: boolean; level: number; found_at: string | null };

/** Everything about the card a hunter is looking for. The host's own number is allowed after a warning in the list. */
export function RescuePanel({ number, onClose, onChanged }: { number: number; onClose: () => void; onChanged: () => void }) {
  const [data, setData] = useState<Rescue | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const sb = supabase();
    const controller = new AbortController();
    let photoUrl: string | null = null;
    sb.rpc("host_rescue", { p_number: number }).then(async ({ data, error }) => {
      if (controller.signal.aborted) return;
      if (error) return setErr(errorText(error));
      const r = data as Rescue;
      setData(r);
      if (r.has_spot_photo) {
        try {
          const { data: auth } = await sb.auth.getSession();
          const response = await fetch(`/api/rescue-photo?number=${number}`, {
            headers: { Authorization: `Bearer ${auth.session?.access_token}` },
            signal: controller.signal,
            cache: "no-store",
          });
          if (!response.ok) throw new Error("Could not load the rescue photo. Try reopening this panel.");
          const blob = await response.blob();
          if (controller.signal.aborted) return;
          photoUrl = URL.createObjectURL(blob);
          setPhoto(photoUrl);
        } catch (e) {
          if (!controller.signal.aborted) setErr(errorText(e));
        }
      }
    });
    return () => {
      controller.abort();
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [number]);

  async function sendHint(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase().rpc("host_send_hint", { p_number: number, p_body: hint });
    setInfo(error ? errorText(error) : "Sent. It shows in their chat from \"Host\".");
    if (!error) setHint("");
  }
  async function unlock() {
    const { error } = await supabase().rpc("host_unlock_next", { p_number: number });
    setInfo(error ? errorText(error) : "Unlocked. They see it now, with a note in their chat.");
    if (!error && data) setData({ ...data, level: data.level + 1 });
    onChanged();
  }
  const levelName = (l: number) => (l >= 4 ? "Photo" : l === 3 ? "Hint 3" : l === 2 ? "Hint 2" : "Sticky note");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04100c]/80 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Rescue ${num(number)}`} onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-3xl bg-cream p-6 text-ink">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold">Rescue {num(number)}{data ? ` · ${data.name}` : ""}</h2>
          <button aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center"><Icon name="x" /></button>
        </div>
        {err && <p role="alert" className="rounded-xl bg-berry/10 p-3 font-semibold text-berry-dark">{err}</p>}
        {data && (
          <>
            <div className="sticky-note px-4 pb-3 pt-5">
              <p className="font-hand text-2xl leading-tight">{data.note ?? "No sticky note written yet."}</p>
            </div>
            {!data.submitted && <p className="rounded-xl bg-gold/20 p-3 text-sm font-semibold">Their Santa hasn&apos;t submitted the clues yet.</p>}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
              <dt className="font-semibold">Hint 2</dt><dd>{data.hint2 ?? "–"}</dd>
              <dt className="font-semibold">Hint 3</dt><dd>{data.hint3 ?? "–"}</dd>
              <dt className="font-semibold">QR card code</dt><dd className="font-mono">{data.tag_code}</dd>
              <dt className="font-semibold">Private code</dt><dd className="font-mono">{data.private_code}</dd>
              <dt className="font-semibold">They can see</dt><dd>up to {levelName(data.level)}{data.found_at ? " · card already found" : ""}</dd>
            </dl>
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
              <img src={photo} alt="Hiding spot" className="max-h-72 w-full rounded-xl object-cover" />
            ) : (
              <p className="text-sm text-ink-soft">No hiding-spot photo yet.</p>
            )}
            <form onSubmit={sendHint} className="flex flex-col gap-2">
              <label htmlFor="godhint" className="text-sm font-semibold">Send a host hint</label>
              <textarea id="godhint" rows={2} value={hint} onChange={(e) => setHint(e.target.value)} maxLength={500}
                className="rounded-xl border-[1.5px] border-[#c9bfae] bg-white p-3" placeholder="Try the room with the piano." />
              <Button disabled={!hint.trim()}>Send hint</Button>
            </form>
            {data.level < 4 && !data.found_at && (
              <Button variant="line" onClick={unlock}>{data.level === 3 ? "Show them the photo now" : `Unlock hint ${data.level + 1} for them now`}</Button>
            )}
            {info && <p className="text-sm font-semibold">{info}</p>}
          </>
        )}
      </div>
    </div>
  );
}
