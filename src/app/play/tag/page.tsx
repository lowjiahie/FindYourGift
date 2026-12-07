"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { num } from "@/lib/format";
import type { MyState } from "@/lib/types";
import { QR } from "@/components/QR";
import { Button, Spinner } from "@/components/ui";

/** Printable QR card (to hide) and private-code sticker (for the gift). */
export default function TagPage() {
  const [state, setState] = useState<MyState | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- needs window
    setOrigin(process.env.NEXT_PUBLIC_SITE_URL || window.location.origin);
    supabase().rpc("my_state").then(({ data }) => setState(data as MyState));
  }, []);

  if (!state) return <Spinner />;
  if (!state.santa) return <p className="p-6">No tag yet. The host hasn&apos;t run the draw.</p>;
  const { recipient_number, tag_code, private_code } = state.santa;
  const url = `${origin}/play?tab=gift&t=${encodeURIComponent(tag_code)}`;

  return (
    <main className="mx-auto flex w-full max-w-md flex-col items-center gap-6 p-6">
      <p className="no-print text-center text-sm text-cream/80">Hide the QR card. Stick the private code on the gift and put the gift under the tree.</p>
      <div className="flex w-[300px] flex-col items-center gap-3 rounded-2xl border-4 border-dashed border-berry bg-white p-6 text-center text-ink">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-berry">{state.event.name}</p>
        <p className="font-serif text-6xl font-bold text-pine">{num(recipient_number)}</p>
        <QR value={url} size={180} label={`QR card for ${num(recipient_number)}`} />
        <p className="font-mono text-xl font-bold tracking-widest">{tag_code}</p>
        <p className="text-sm text-ink-soft">Only {num(recipient_number)} may take this. Not yours? Put it back where you found it.</p>
      </div>
      <div className="flex w-[300px] flex-col items-center gap-1 rounded-2xl border-4 border-dashed border-pine bg-white p-5 text-center text-ink">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-pine">Gift sticker · private code</p>
        <p className="font-mono text-5xl font-bold tracking-[0.2em]">{private_code}</p>
      </div>
      <div className="no-print flex w-full flex-col gap-3">
        <Button onClick={() => window.print()}>Print</Button>
        <Link href="/play" className="text-center text-sm font-semibold text-gold underline">Back to the game</Link>
      </div>
    </main>
  );
}
