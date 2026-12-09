"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { useSession } from "@/lib/useAuth";
import { errorText, supabase } from "@/lib/supabase";
import { num } from "@/lib/format";
import type { HostRow } from "@/lib/types";
import { xlsxBlob } from "@/lib/xlsx";
import { downloadFile } from "@/components/PhotoViewer";
import { Button, Notice, Spinner } from "@/components/ui";

type Tag = { number: number; tag_code: string; private_code: string };
type Line = { number: number; name: string; tag_code: string; private_code: string; claimed: boolean; is_me: boolean };

/**
 * Backup list for when the app is down: each player's name and number with the private
 * code on the sticky note of the gift they should take from under the tree. Only the
 * person who receives each gift is listed, never their Santa.
 */
export default function BackupCodesPage() {
  const router = useRouter();
  const session = useSession();
  const [lines, setLines] = useState<Line[] | null>(null);
  const [eventName, setEventName] = useState("");
  const [showMine, setShowMine] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [when, setWhen] = useState("");

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    const sb = supabase();
    Promise.all([sb.rpc("host_tags"), sb.rpc("host_overview"), sb.from("event").select("name").eq("id", 1).single()]).then(([t, o, e]) => {
      if (t.error || o.error) return setErr(errorText((t.error ?? o.error)!));
      const byNumber = new Map((o.data as HostRow[]).filter((r) => r.number != null).map((r) => [r.number!, r]));
      setLines((t.data as Tag[]).map((tag) => {
        const r = byNumber.get(tag.number);
        return { ...tag, name: r?.name ?? "", claimed: !!r?.checked_in_at, is_me: !!r?.is_me };
      }));
      setEventName(e.data?.name ?? "");
      setWhen(new Date().toLocaleString());
    });
  }, [session, router]);

  if (err) return <main className="mx-auto flex max-w-md flex-col gap-4 p-6"><Notice tone="error">{err}</Notice><Link href="/host" className="text-gold underline">Back to host dashboard</Link></main>;
  if (!lines) return <Spinner />;

  const hasMe = lines.some((l) => l.is_me);
  const code = (l: Line) => (l.is_me && !showMine ? "(hidden: your own)" : l.private_code);

  async function exportExcel() {
    setBusy(true);
    try {
      const rows = [
        ["Number", "Name", "Private code (on the gift)", "Public code (QR card)", "Claimed"],
        ...lines!.map((l) => [num(l.number), l.name, code(l), l.is_me && !showMine ? "" : l.tag_code, l.claimed ? "Yes" : ""]),
      ];
      const safe = (eventName || "event").replace(/[^\w-]+/g, "-");
      await downloadFile(await xlsxBlob("Private codes", rows, [10, 28, 28, 24, 10]), `${safe}-private-codes.xlsx`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex flex-col gap-5 p-4 print:block print:p-0">
      <style>{"@page { size: A4 portrait; margin: 12mm; } @media print { html, body { display: block; height: auto; min-height: 0; background: #fff; } }"}</style>

      <div className="no-print mx-auto flex w-full max-w-md flex-col gap-3">
        <Link href="/host" className="min-h-11 self-start text-sm font-semibold text-gold underline">← Host dashboard</Link>
        <h1 className="font-serif text-2xl font-bold">Backup list of private codes</h1>
        {lines.length === 0 ? (
          <Notice>Nothing here yet. Run the draw first.</Notice>
        ) : (
          <>
            <p className="text-sm text-cream/80">
              If the app goes down, use this list at the tree: find the person&apos;s name, read their private code, and hand them the gift with that code on its sticky note.
            </p>
            <p className="text-sm text-cream/70">It shows who receives each gift, never who their Santa is. Keep it private: anyone holding it can claim any gift. Save a copy before the event.</p>
            {hasMe && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={showMine} onChange={(e) => setShowMine(e.target.checked)} className="h-5 w-5 shrink-0" />
                Show my own codes too (spoils your own gift)
              </label>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="gold" onClick={() => window.print()}><Printer size={18} aria-hidden="true" /> Print / PDF</Button>
              <Button variant="line" onClick={exportExcel} disabled={busy}><Download size={18} aria-hidden="true" /> {busy ? "Making…" : "Excel"}</Button>
            </div>
            <p className="text-xs text-cream/60">For a PDF, pick &ldquo;Save as PDF&rdquo; as the printer.</p>
          </>
        )}
      </div>

      {lines.length > 0 && (
        <section aria-label="Private codes" className="mx-auto w-full max-w-[194mm] overflow-x-auto rounded-xl bg-white p-5 text-ink print:max-w-none print:rounded-none print:p-0">
          <header className="mb-3 flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
            <div>
              <p className="text-[9pt] font-bold uppercase tracking-wider text-berry">{eventName}</p>
              <h2 className="font-serif text-xl font-bold">Private codes backup: confidential</h2>
            </div>
            <p className="shrink-0 text-[9pt] text-ink-soft">{lines.length} players · {when}</p>
          </header>
          <table className="w-full border-collapse text-left text-[11pt]">
            <thead>
              <tr className="border-b border-ink/40 text-[9pt] uppercase tracking-wider text-ink-soft">
                <th className="py-1.5 pr-3">No.</th>
                <th className="py-1.5 pr-3">Name</th>
                <th className="py-1.5 pr-3">Private code</th>
                <th className="py-1.5 pr-3">QR card code</th>
                <th className="py-1.5">Claimed</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.tag_code} className="break-inside-avoid border-b border-ink/15">
                  <td className="py-1.5 pr-3 font-serif font-bold text-pine">{num(l.number)}</td>
                  <td className="py-1.5 pr-3">{l.name}</td>
                  <td className={`py-1.5 pr-3 font-mono font-bold tracking-wider ${l.is_me && !showMine ? "text-[9pt] font-normal italic text-ink-soft" : "text-[13pt]"}`}>{code(l)}</td>
                  <td className="py-1.5 pr-3 font-mono text-[9pt] text-ink-soft">{l.is_me && !showMine ? "" : l.tag_code}</td>
                  <td className="py-1.5">{l.claimed ? "✓" : "☐"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
