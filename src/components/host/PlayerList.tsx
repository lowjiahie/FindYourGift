"use client";

import { useState } from "react";
import { num } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import type { HostRow, Phase } from "@/lib/types";
import { hostChecklist } from "@/lib/checklist";

export type Run = (label: string, fn: () => PromiseLike<{ error: unknown }>, confirmText?: string) => Promise<void>;

type Filter = "all" | "todo" | "done";
type Tone = "todo" | "mid" | "done" | "off";

const toneClass: Record<Tone, string> = {
  todo: "bg-berry/25 text-[#ffc2cc]",
  mid: "bg-gold/20 text-gold",
  done: "bg-[#2f7a55]/40 text-[#b6f0cf]",
  off: "bg-cream/10 text-cream/60",
};

/** Their Santa job: clues not started, a draft, or submitted (= card hidden). */
function clueStatus(r: HostRow): { text: string; tone: Tone } | null {
  if (!r.clues) return null;
  if (r.clues === "submitted") return { text: "Card hidden", tone: "done" };
  if (r.clues === "draft") return { text: "Hints drafted", tone: "mid" };
  return { text: "Not started", tone: "todo" };
}

/** Their own hunt. */
function huntStatus(r: HostRow, phase: Phase): { text: string; tone: Tone } | null {
  if (!r.has_gift || phase === "setup" || phase === "hiding") return null;
  if (r.checked_in_at) return { text: "Claimed", tone: "done" };
  if (r.found_at) return { text: "Card found", tone: "mid" };
  return { text: phase === "hunting" ? `Searching · ${r.level != null && r.level >= 4 ? "photo" : `hint ${r.level ?? 1}`}` : "Not found", tone: "todo" };
}

/** The status the filters use in each phase. */
function mainTone(r: HostRow, phase: Phase): Tone {
  if (phase === "setup") return r.joined ? "done" : "todo";
  if (!r.has_gift) return "off";
  if (phase === "hiding") return clueStatus(r)?.tone ?? "off";
  return huntStatus(r, phase)?.tone ?? "off";
}

const filterNames: Record<Phase, [string, string]> = {
  setup: ["Not joined", "Joined"],
  hiding: ["Not submitted", "Card hidden"],
  hunting: ["Not claimed", "Claimed"],
  ended: ["Not claimed", "Claimed"],
};

/** Every player with their status and actions in view: no tapping to expand. */
export function PlayerList({ rows, phase, run, onRescue }: {
  rows: HostRow[]; phase: Phase; run: Run; onRescue: (n: number) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const matches = (r: HostRow, f: Filter) => {
    const t = mainTone(r, phase);
    return f === "all" || (f === "done" ? t === "done" : t === "todo" || t === "mid");
  };
  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => matches(r, filter) && (!q || `${r.name} ${r.email} ${num(r.number)}`.toLowerCase().includes(q)));

  if (rows.length === 0) return <p className="py-8 text-center text-cream/70">No guests yet. Add them in the Guests tab.</p>;

  return (
    <div className="flex flex-col">
      <label htmlFor="find-player" className="sr-only">Search players</label>
      <input id="find-player" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or number"
        className="min-h-11 rounded-lg border border-cream/25 bg-pine-dark px-3 text-base text-cream placeholder:text-cream/50" />

      <div className="flex gap-5 border-b border-cream/15 text-sm" role="group" aria-label="Filter players">
        {([["all", "All"], ["todo", filterNames[phase][0]], ["done", filterNames[phase][1]]] as [Filter, string][]).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
            className={`-mb-px min-h-11 border-b-2 ${filter === id ? "border-gold font-semibold text-cream" : "border-transparent text-cream/65"}`}>
            {label} <span className="tabular-nums text-cream/55">{rows.filter((r) => matches(r, id)).length}</span>
          </button>
        ))}
      </div>

      {phase !== "setup" && (
        <p className="pt-2 text-xs text-cream/55">Left: their Santa job (hiding the card). Right: their own hunt.</p>
      )}

      <ul className="divide-y divide-cream/10">
        {shown.map((r) => <Row key={r.id} r={r} phase={phase} run={run} onRescue={onRescue} />)}
      </ul>
      {shown.length === 0 && <p className="py-8 text-center text-cream/70">No players match.</p>}
    </div>
  );
}

function Row({ r, phase, run, onRescue }: { r: HostRow; phase: Phase; run: Run; onRescue: (n: number) => void }) {
  const sb = supabase();
  const clue = clueStatus(r);
  const hunt = huntStatus(r, phase);
  const steps = hostChecklist(r).filter((s) => phase === "hiding" || s.key !== "wish");
  const missing = steps.filter((s) => !s.done);
  const N = num(r.number);

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-3">
        <span className="w-8 shrink-0 text-sm font-semibold tabular-nums text-gold">{r.number == null ? "–" : String(r.number).padStart(2, "0")}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{r.name}{r.is_me && <span className="ml-1.5 text-sm font-normal text-cream/55">(you)</span>}</p>
          <p className="truncate text-xs text-cream/55">{r.email}</p>
        </div>
        {phase === "setup" && <Chip tone={r.joined ? "done" : "todo"}>{r.joined ? "Joined" : "Not joined"}</Chip>}
        {phase !== "setup" && !r.has_gift && <Chip tone="off">Not in the loop</Chip>}
      </div>

      {phase !== "setup" && r.has_gift && (
        <div className="flex flex-wrap items-center gap-1.5 pl-11">
          {clue && <Chip tone={clue.tone}>{clue.text}</Chip>}
          {hunt && <Chip tone={hunt.tone}>{hunt.text}</Chip>}
          {(phase === "hiding" || phase === "hunting") && (
            <Chip tone={missing.length ? "mid" : "done"}>Checklist {steps.length - missing.length}/{steps.length}</Chip>
          )}
        </div>
      )}
      {phase !== "setup" && phase !== "ended" && r.has_gift && missing.length > 0 && (
        <p className="pl-11 text-xs leading-snug text-cream/70">
          <span className="font-semibold text-[#ffc2cc]">Still to do:</span> {missing.map((s) => s.short).join(" · ")}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5 pl-11">
        {r.has_gift && r.number != null && phase === "hunting" && !r.found_at && (r.level ?? 1) < 4 && (
          <Action onClick={() => run(`Rescued ${N}: they can now see the photo of the hiding spot.`, () => sb.rpc("host_rescue_reveal", { p_number: r.number }),
            r.is_me
              ? `${N} is YOUR OWN gift. Rescue it? You'll see the photo of where your own public QR code is hidden, which spoils your hunt.`
              : `Rescue ${N}? They'll see the photo of where their public QR code is hidden, right now.`)}>Rescue</Action>
        )}
        {r.has_gift && r.number != null && phase !== "setup" && (
          <Action onClick={() => r.is_me
            ? run(`Showing the clues for your own gift ${N}.`, async () => { onRescue(r.number!); return { error: null }; },
                `${N} is YOUR OWN gift. Open its clues? You'll see the riddle, hints, codes and the photo of the hiding spot, which spoils your hunt.`)
            : onRescue(r.number!)}>Clues</Action>
        )}
        {r.has_gift && r.number != null && phase === "hunting" && !r.found_at && (
          <Action onClick={() => run(`Marked ${N} as found`, () => sb.rpc("host_mark", { p_number: r.number, p_what: "found" }), `Mark ${N} as having found their public QR code? They will see their private code.`)}>Mark found</Action>
        )}
        {r.found_at && !r.checked_in_at && (
          <Action onClick={() => run(`Checked in ${N}`, () => sb.rpc("host_mark", { p_number: r.number, p_what: "checkin" }), `Check in ${N} without a photo?`)}>Check in</Action>
        )}
        {!r.has_gift && phase === "hiding" && (
          <Action onClick={() => run(`${r.name} added to the loop`, () => sb.rpc("host_insert_late", { p_id: r.id }), `Add ${r.name} to the loop? One Santa's target number will change and they'll be told to reprint their card.`)}>Add to loop</Action>
        )}
        <Action danger onClick={() =>
          phase === "setup" || !r.has_gift
            ? run(`Removed ${r.name}. They are no longer on the list and won't be in the draw.`, async () => {
                // Check a row really went: a delete that matches nothing isn't an error by itself.
                const res = await sb.from("participants").delete().eq("id", r.id).select("id");
                if (!res.error && (res.data?.length ?? 0) === 0) return { error: { message: `Nothing was removed for ${r.name}. Reload the page and try again.` } };
                return res;
              }, `Remove ${r.name} (${r.email}) from the guest list? They won't be in the draw.`)
            : run(`Removed ${r.name}; the loop was reconnected`, () => sb.rpc("host_remove_player", { p_id: r.id }), `Remove ${r.name} (no-show)? Their Santa's gift goes to the next person instead.`)
        }>Remove</Action>
      </div>
    </li>
  );
}

function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${toneClass[tone]}`}>{children}</span>;
}

function Action({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={`min-h-10 rounded-lg border px-3 text-sm font-semibold ${danger ? "ml-auto border-transparent text-[#ffb3bf] hover:bg-berry/20" : "border-cream/30 hover:bg-cream/10"}`}>
      {children}
    </button>
  );
}
