"use client";

import { useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { Button, Notice } from "@/components/ui";
import { Heart, TreePine } from "lucide-react";

/**
 * What I'd like to receive. My Secret Santa sees it next to my number;
 * everyone else reads it on the wish tree, with no name or number.
 */
export function WishCard({ wish, open, refresh }: { wish: string | null; open: boolean; refresh: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await supabase().rpc("save_wish", { p_wish: draft });
    if (error) setErr(errorText(error));
    else {
      await refresh();
      setEditing(false);
    }
    setBusy(false);
  }

  const showForm = open && (editing || !wish);

  return (
    <section className="flex flex-col gap-2.5 rounded-2xl bg-cream/5 p-4">
      <h2 id="my-wish" className="flex scroll-mt-24 items-center gap-2 font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-berry/80 text-white"><Heart size={16} className={wish ? "fill-white" : "bob"} aria-hidden="true" /></span>
        My gift wish
        <span className="ml-auto flex items-center gap-1 text-[12px] font-semibold text-cream/55"><TreePine size={12} aria-hidden="true" /> On the wish tree</span>
      </h2>
      {showForm ? (
        <form onSubmit={save} className="flex flex-col gap-2.5">
          <label htmlFor="wish" className="text-[13px] text-cream/70">
            Everyone reads it on the wish tree, with no name or number. Ideas only, not your name. You can change it until the hunt starts.
          </label>
          <textarea id="wish" rows={3} maxLength={300} value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder="e.g. A cosy mug, dark chocolate, anything with cats"
            className="w-full scroll-mt-32 resize-none rounded-lg border-[1.5px] border-[#c9bfae] bg-white px-4 py-3 text-base text-ink" />
          {err && <Notice tone="error">{err}</Notice>}
          <Button disabled={busy || (!draft.trim() && !wish)}>{busy ? "Saving…" : "Save my wish"}</Button>
          {wish && <button type="button" onClick={() => setEditing(false)} className="min-h-11 text-sm font-semibold text-gold underline">Cancel</button>}
        </form>
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words font-hand text-2xl leading-tight">{wish ?? "You didn't write a wish."}</p>
          {open && (
            <button type="button" onClick={() => { setDraft(wish ?? ""); setEditing(true); }} className="min-h-11 self-start text-sm font-semibold text-gold underline">
              Edit my wish
            </button>
          )}
        </>
      )}
    </section>
  );
}
