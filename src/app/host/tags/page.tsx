"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useAuth";
import { errorText, supabase } from "@/lib/supabase";
import { num } from "@/lib/format";
import { QR } from "@/components/QR";
import { Button, Notice, Spinner } from "@/components/ui";

type Tag = { number: number; tag_code: string; private_code: string };


// Grid on one A4 sheet. Cells are about 65x70, 49x56 and 39x40 mm.
const layouts = {
  12: { cols: 3, rows: 4, qr: "40mm", big: "26pt", small: "11pt" },
  20: { cols: 4, rows: 5, qr: "30mm", big: "20pt", small: "10pt" },
  35: { cols: 5, rows: 7, qr: "23mm", big: "14pt", small: "8pt" },
} as const;
type PerPage = keyof typeof layouts;

/** Every QR card on as few A4 sheets as possible. Numbers and public codes only, never who sends to whom. */
export default function AllTagsPage() {
  const router = useRouter();
  const session = useSession();
  const [tags, setTags] = useState<Tag[] | null>(null);
  const [eventName, setEventName] = useState("");
  const [origin, setOrigin] = useState("");
  const [perPage, setPerPage] = useState<PerPage>(20);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- needs window
    setOrigin(process.env.NEXT_PUBLIC_SITE_URL || window.location.origin);
    const sb = supabase();
    Promise.all([sb.rpc("host_tags"), sb.from("event").select("name").eq("id", 1).single()]).then(([t, e]) => {
      if (t.error) return setErr(errorText(t.error));
      setTags(t.data as Tag[]);
      setEventName(e.data?.name ?? "");
    });
  }, [session, router]);

  if (err) return <main className="mx-auto flex max-w-md flex-col gap-4 p-6"><Notice tone="error">{err}</Notice><Link href="/host" className="text-gold underline">Back to host dashboard</Link></main>;
  if (!tags) return <Spinner />;

  const layout = layouts[perPage];
  const pages = Array.from({ length: Math.ceil(tags.length / perPage) }, (_, i) => tags.slice(i * perPage, (i + 1) * perPage));
  const local = /\/\/(localhost|127\.|[^/]*\.localhost)/.test(origin);

  return (
    <main className="flex flex-col gap-5 p-4 print:block print:p-0">
      <style>{"@page { size: A4 portrait; margin: 8mm; } @media print { html, body { display: block; height: auto; min-height: 0; } }"}</style>

      <div className="no-print mx-auto flex w-full max-w-md flex-col gap-3">
        <Link href="/host" className="min-h-11 self-start text-sm font-semibold text-gold underline">← Host dashboard</Link>
        <h1 className="font-serif text-2xl font-bold">Print all QR cards</h1>
        {tags.length === 0 ? (
          <Notice>Nothing to print yet. Run the draw first.</Notice>
        ) : (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm text-cream/75">QR cards on each A4 sheet</legend>
              <div className="flex gap-1 rounded-lg bg-pine-dark p-1">
                {([12, 20, 35] as PerPage[]).map((n) => (
                  <button key={n} type="button" aria-pressed={perPage === n} onClick={() => setPerPage(n)}
                    className={`min-h-11 flex-1 rounded-md text-sm font-semibold ${perPage === n ? "bg-cream text-ink" : "text-cream/70"}`}>
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="text-sm text-cream/80">
              <strong>{tags.length} QR cards on {pages.length} sheet{pages.length > 1 ? "s" : ""}.</strong> Print on A4 at 100% scale, then cut along the dashed lines.
            </p>
            <p className="text-sm text-cream/70">Each Santa picks up the card with their hunter&apos;s number. Their private code is in their Hide tab: they write it on a sticky note and stick it on the gift. Lay them out on a table: handing them out yourself would show you who sends to whom.</p>
            <p className="text-sm text-cream/70">You are playing too, so try not to read your own number&apos;s codes while you cut.</p>
            {local && <Notice tone="error">These QR codes point to {origin}, which only works on this computer. Print from your live website before the event.</Notice>}
            <Button variant="gold" onClick={() => window.print()}>Print</Button>
          </>
        )}
      </div>

      <div className="overflow-x-auto print:overflow-visible">
        {pages.map((page, i) => (
          <section key={i} aria-label={`Sheet ${i + 1}`}
            className="mx-auto mb-5 grid bg-white text-ink print:m-0 print:break-after-page print:last:break-after-auto"
            style={{ width: "194mm", height: "279mm", gridTemplateColumns: `repeat(${layout.cols}, 1fr)`, gridTemplateRows: `repeat(${layout.rows}, 1fr)` }}>
            {page.map((t) => (
              <div key={t.tag_code} className="flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden border border-dashed border-ink-soft/50 text-center leading-tight">
                {perPage !== 35 && <p className="max-w-full truncate px-1 text-[7pt] font-bold uppercase tracking-wider text-berry">{eventName}</p>}
                <p className="font-serif font-bold text-pine" style={{ fontSize: layout.big }}>{num(t.number)}</p>
                <div className="[&>*]:!size-full" style={{ width: layout.qr, height: layout.qr }}>
                  <QR value={`${origin}/play?tab=gift&t=${encodeURIComponent(t.tag_code)}`} size={160} label={`QR card for ${num(t.number)}`} />
                </div>
                <p className="font-mono font-bold tracking-wider" style={{ fontSize: layout.small }}>{t.tag_code}</p>
              </div>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
