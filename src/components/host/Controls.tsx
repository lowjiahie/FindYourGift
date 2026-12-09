"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2, Dices, Download, Flag, Gift, KeyRound, PartyPopper, Play, Printer, QrCode, RotateCcw, ScanLine, Search, Square, Users, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { HostRow } from "@/lib/types";
import { Button } from "@/components/ui";
import { Progress } from "@/components/play/Progress";
import { downloadFile } from "@/components/PhotoViewer";
import type { Run } from "./PlayerList";

const hostSteps = [
  { name: "Join", icon: Users },
  { name: "Hide", icon: Gift },
  { name: "Hunt", icon: Search },
  { name: "Wrap up", icon: Flag },
];

export function StatTile({ icon: Icon, label, value, total }: { icon: LucideIcon; label: string; value: number; total: number }) {
  const pct = total ? (value / total) * 100 : 0;
  const all = total > 0 && value === total;
  return (
    <div className={`flex flex-col gap-1.5 rounded-2xl p-3 ${all ? "bg-gold/15" : "bg-pine-dark/70"}`}>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-cream/70">
        <Icon size={14} className="text-gold" aria-hidden="true" /> {label}
        {all && <CheckCircle2 size={14} className="pop ml-auto text-gold" aria-label="all done" />}
      </p>
      <p className="font-serif text-2xl font-bold tabular-nums leading-none">
        <span key={value} className="pop inline-block">{value}</span><span className="text-sm text-cream/50"> / {total}</span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-cream/10"><div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export function GameControls({ phase, rows, run }: { phase: string; rows: HostRow[]; run: Run }) {
  const [onlyJoined, setOnlyJoined] = useState(false);
  const sb = supabase();
  const notJoined = rows.filter((r) => !r.joined).length;
  const at = ["setup", "hiding", "hunting", "ended"].indexOf(phase);
  const done = [at >= 1, at >= 2, at >= 3, at >= 3];
  const notSubmitted = rows.filter((r) => r.clues && r.clues !== "submitted").length;
  const stage: { icon: LucideIcon; anim: string; title: string; body: string }[] = [
    { icon: Users, anim: "bob", title: "Guests are joining", body: "Run the draw once everyone is on the list." },
    { icon: QrCode, anim: "bob", title: "Santas are hiding cards", body: notSubmitted ? `${notSubmitted} Santa${notSubmitted > 1 ? "s" : ""} still to submit.` : "Everyone has submitted. Ready when you are!" },
    { icon: ScanLine, anim: "wiggle", title: "The hunt is on!", body: "Keep an eye on who's stuck and rescue them." },
    { icon: PartyPopper, anim: "wiggle", title: "That's a wrap", body: "Merry Christmas! The big screen shows the finale." },
  ];
  const st = stage[Math.max(0, at)];
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-cream p-5 text-ink shadow-xl" aria-label="Game controls">
      <div className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-berry text-white shadow"><st.icon size={28} className={st.anim} aria-hidden="true" /></span>
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wider text-berry">Step {at + 1} of 4</p>
          <h2 className="font-serif text-2xl font-bold leading-tight">{st.title}</h2>
          <p className="text-sm text-ink-soft">{st.body}</p>
        </div>
      </div>
      <div className="rounded-xl bg-pine p-3 text-cream"><Progress done={done} steps={hostSteps} label="Event progress" /></div>

      {phase === "setup" && (
        <>
          <p className="flex items-start gap-2 text-sm text-ink-soft"><Dices size={18} className="mt-0.5 shrink-0 text-berry" aria-hidden="true" /> One big loop: nobody gets themselves, nobody swaps with each other.</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyJoined} onChange={(e) => setOnlyJoined(e.target.checked)} className="h-5 w-5 shrink-0" />
            Only people who have joined ({notJoined} haven&apos;t; they&apos;ll be removed)
          </label>
          <Button className="glow" onClick={() => {
            const inDraw = onlyJoined ? rows.filter((r) => r.joined) : rows;
            run(`Draw done for ${inDraw.length} players! Everyone now sees their numbers.`,
              () => sb.rpc("host_draw", { p_only_joined: onlyJoined }),
              `Run the draw for these ${inDraw.length} players? ${inDraw.map((r) => r.name).join(", ")}.${onlyJoined && notJoined ? ` ${notJoined} who haven't joined will be removed.` : ""} Everyone's numbers appear on their phones.`);
          }}>
            <Dices size={18} aria-hidden="true" /> Run the draw
          </Button>
        </>
      )}
      {phase === "hiding" && (
        <Button className={notSubmitted ? "" : "glow"} onClick={() => run("The hunt is on!", () => sb.rpc("host_set_phase", { p_phase: "hunting" }), `Start the hunt? Every sticky note unlocks right now.${notSubmitted ? ` ${notSubmitted} Santa(s) have not submitted their clues yet.` : ""}`)}>
          <Play size={18} aria-hidden="true" /> Start the hunt
        </Button>
      )}
      {phase === "hunting" && (
        <Button variant="line" onClick={() => run("Event finished.", () => sb.rpc("host_set_phase", { p_phase: "ended" }), "End the event? Chats close and the big screen shows the finale.")}>
          <Square size={16} aria-hidden="true" /> End the event
        </Button>
      )}
      {phase === "ended" && (
        <Button variant="gold" onClick={() => run("The hunt is open again.", () => sb.rpc("host_set_phase", { p_phase: "hunting" }), "Reopen the hunt? Chats and check-in open again. The timer still counts from when the hunt first started, so hints may unlock at once.")}>
          <Play size={18} aria-hidden="true" /> Reopen the hunt
        </Button>
      )}
      {(phase === "hiding" || phase === "hunting") && (
        <Link href="/host/tags" className="flex min-h-12 items-center justify-center gap-2 rounded-lg border-[1.5px] border-pine font-semibold text-pine hover:bg-pine/5">
          <Printer size={18} aria-hidden="true" /> Print all QR cards
        </Link>
      )}
      {phase !== "setup" && (
        <Link href="/host/codes" className="flex min-h-12 items-center justify-center gap-2 rounded-lg border-[1.5px] border-pine font-semibold text-pine hover:bg-pine/5">
          <KeyRound size={18} aria-hidden="true" /> Backup list of private codes
        </Link>
      )}
      {(phase === "hunting" || phase === "ended") && <DownloadAll />}
      {phase !== "setup" && (
        <button onClick={() => run("Game reset. Numbers, gifts and chats are cleared.", () => sb.rpc("host_reset_game"), "Reset the whole game? This deletes all numbers, sticky notes, chats and check-ins. Guests stay on the list. This cannot be undone.")}
          className="flex min-h-11 items-center gap-1.5 self-start text-sm text-ink-soft underline">
          <RotateCcw size={14} aria-hidden="true" /> Reset the game (for testing)
        </button>
      )}
    </section>
  );
}

/** Every check-in and unboxing photo in one zip, named by player. */
function DownloadAll() {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    setErr(null);
    setBusy("Collecting photos…");
    try {
      const sb = supabase();
      const { data, error } = await sb.rpc("host_all_photos");
      if (error) throw error;
      const list = [
        ...(data.checkins as { name: string; number: number; path: string }[]).map((p) => ({ ...p, bucket: "checkins", folder: "check-ins" })),
        ...(data.gifts as { name: string; number: number; path: string }[]).map((p) => ({ ...p, bucket: "gifts", folder: "gift-photos" })),
      ];
      if (!list.length) throw new Error("No photos yet.");
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      let n = 0;
      const missed: string[] = [];
      for (const p of list) {
        setBusy(`Adding photo ${++n} of ${list.length}…`);
        const url = sb.storage.from(p.bucket).getPublicUrl(p.path).data.publicUrl;
        try {
          const blob = await (await fetch(url)).blob();
          const who = `${String(p.number).padStart(2, "0")}-${p.name.replace(/[^\w-]+/g, "-")}`;
          zip.file(`${p.folder}/${who}-${n}.jpg`, blob);
        } catch {
          missed.push(p.name);
        }
      }
      setBusy("Making the zip…");
      await downloadFile(await zip.generateAsync({ type: "blob" }), "christmas-photos.zip");
      if (missed.length) setErr(`Couldn't fetch ${missed.length} photo(s): ${missed.join(", ")}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Download failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Button variant="line" onClick={run} disabled={!!busy}>
        <Download size={18} aria-hidden="true" /> {busy ?? "Download all photos (.zip)"}
      </Button>
      {err && <p role="alert" className="text-sm font-semibold text-berry-dark">{err}</p>}
    </>
  );
}
