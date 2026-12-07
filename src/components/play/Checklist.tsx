"use client";

import { useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { errorText, supabase } from "@/lib/supabase";
import type { Step } from "@/lib/checklist";
import type { Tab } from "@/lib/types";

/** One list of steps: tap a box to tick it yourself, or jump to where it gets done. */
export function StepList({ steps, go, refresh, tone = "dark" }: {
  steps: Step[]; go: (t: Tab, target?: string) => void; refresh: () => Promise<void>; tone?: "dark" | "light";
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const light = tone === "light";

  async function toggle(s: Step) {
    if (!s.manual) return;
    setBusy(s.key);
    setErr(null);
    const { error } = await supabase().rpc("set_task", { p_key: s.manual, p_done: !s.done });
    if (error) setErr(errorText(error));
    await refresh();
    setBusy(null);
  }

  return (
    <>
      <ul className={`divide-y ${light ? "divide-ink/10" : "divide-cream/10"}`}>
        {steps.map((s) => (
          <li key={s.key} className="flex min-h-12 items-center gap-3 py-2">
            {s.manual ? (
              <button type="button" role="checkbox" aria-checked={s.done} aria-label={s.label} disabled={busy === s.key} onClick={() => toggle(s)}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 ${s.done ? "border-gold bg-gold text-[#1b140a]" : light ? "border-ink/40" : "border-cream/50"}`}>
                {s.done && <Check size={16} strokeWidth={3} aria-hidden="true" />}
              </button>
            ) : (
              <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${s.done ? "border-gold bg-gold text-[#1b140a]" : light ? "border-dashed border-ink/35" : "border-dashed border-cream/40"}`}>
                {s.done && <Check size={16} strokeWidth={3} />}
              </span>
            )}
            <span className={`flex-1 text-[15px] leading-snug ${s.done ? (light ? "text-ink/50 line-through" : "text-cream/50 line-through") : ""}`}>
              {s.label}{s.optional && <span className={light ? "text-ink/50" : "text-cream/50"}> (optional)</span>}
              <span className="sr-only">{s.done ? " (done)" : " (to do)"}</span>
            </span>
            {!s.done && s.tab && !s.manual && (
              <button type="button" onClick={() => go(s.tab!, s.target)} aria-label={`Go: ${s.label}`}
                className={`flex h-10 shrink-0 items-center gap-0.5 rounded-lg px-2 text-sm font-semibold ${light ? "text-berry" : "text-gold"}`}>
                Go <ChevronRight size={16} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {err && <p role="alert" className="text-sm font-semibold text-[#ffc2cc]">{err}</p>}
    </>
  );
}

/** The checklist card on the Home tab. */
export function Checklist({ santa, hunter, recipient, go, refresh }: {
  santa: Step[]; hunter: Step[]; recipient: string; go: (t: Tab, target?: string) => void; refresh: () => Promise<void>;
}) {
  if (!santa.length && !hunter.length) return null;
  const all = [...santa, ...hunter].filter((s) => !s.optional);
  const done = all.filter((s) => s.done).length;
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-pine-dark/70 p-4" aria-label="Your checklist">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Your checklist</h2>
        <span className="text-sm font-semibold tabular-nums text-gold">{done} / {all.length} done</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-cream/10">
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
      </div>
      {hunter.length > 0 && (
        <>
          <h3 className="mt-1 text-[13px] font-semibold uppercase tracking-wider text-cream/60">Your hunt</h3>
          <StepList steps={hunter} go={go} refresh={refresh} />
        </>
      )}
      {santa.length > 0 && (
        <>
          <h3 className="mt-1 text-[13px] font-semibold uppercase tracking-wider text-cream/60">Your Santa job for {recipient}</h3>
          <StepList steps={santa} go={go} refresh={refresh} />
          <p className="text-xs text-cream/55">Tap a square to tick it yourself. Round ones tick themselves.</p>
        </>
      )}
    </section>
  );
}
