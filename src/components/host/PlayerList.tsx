"use client";

import { useState } from "react";
import { num } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import type { HostRow, Phase } from "@/lib/types";

export type Run = (label: string, fn: () => PromiseLike<{ error: unknown }>, confirmText?: string) => Promise<void>;

type Filter = "all" | "todo" | "done";
type Tone = "todo" | "mid" | "done" | "off";

const toneClass: Record<Tone, string> = {
  todo: "text-[#ffb3bf]",
  mid: "text-gold",
  done: "text-[#9fe0bd]",
  off: "text-cream/55",
};

/** The one thing the host needs to know about a player in the current phase. */
function status(r: HostRow, phase: Phase): { text: string; tone: Tone } {
  if (phase === "setup") return r.joined ? { text: "Joined", tone: "done" } : { text: "Not joined", tone: "todo" };
  if (!r.has_gift) return { text: "Not in the loop", tone: "off" };
  if (phase === "hiding") return r.hid_gift ? { text: "Gift hidden", tone: "done" } : { text: "Not hidden yet", tone: "todo" };
  if (r.checked_in_at) return { text: "Checked in", tone: "done" };
  if (r.found_at) return { text: "Found", tone: "mid" };
  return { text: phase === "hunting" ? "Searching" : "Not found", tone: "todo" };
}

const filterNames: Record<Phase, [string, string]> = {
  setup: ["Not joined", "Joined"],
  hiding: ["To hide", "Hidden"],
  hunting: ["Not checked in", "Checked in"],
  ended: ["Not checked in", "Checked in"],
};

/** One short row per player so a long guest list stays scannable; tap a row for details and actions. */
export function PlayerList({ rows, phase, run, onRescue }: {
  rows: HostRow[]; phase: Phase; run: Run; onRescue: (n: number) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const bucket = (r: HostRow) => status(r, phase).tone;
  const matches = (r: HostRow, f: Filter) =>
    f === "all" || (f === "done" ? bucket(r) === "done" : bucket(r) === "todo" || bucket(r) === "mid");
  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => matches(r, filter) && (!q || `${r.name} ${r.email} ${num(r.number)}`.toLowerCase().includes(q)));

  if (rows.length === 0) return <p className="py-8 text-center text-cream/70">No guests yet. Add them in the Guests tab.</p>;

  return (
    <div className="flex flex-col">
      <label htmlFor="find-player" className="sr-only">Search players</label>
      <input id="find-player" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or number"
        className="min-h-11 rounded-lg border border-cream/25 bg-pine-dark px-3 text-base text-cream placeholder:text-cream/50" />

      <div className="flex gap-5 border-b border-cream/15 text-sm" role="group" aria-label="Filter players">
        {([["all", "All"], ["todo", filterNames[phase][0]], ["done", filterNames[phase][1]]] as [Filter, string][]).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
            className={`-mb-px min-h-11 border-b-2 ${filter === id ? "border-gold font-semibold text-cream" : "border-transparent text-cream/65"}`}>
            {label} <span className="tabular-nums text-cream/55">{rows.filter((r) => matches(r, id)).length}</span>
          </button>
        ))}
      </div>

      <ul className="divide-y divide-cream/10">
        {shown.map((r) => {
          const s = status(r, phase);
          const expanded = open === r.id;
          return (
            <li key={r.id}>
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.id)}
                className="flex min-h-12 w-full items-center gap-3 text-left">
                <span className="w-8 shrink-0 text-sm tabular-nums text-cream/55">{r.number == null ? "–" : String(r.number).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1 truncate">{r.name}{r.is_me && <span className="ml-1.5 text-sm text-cream/55">(you)</span>}</span>
                <span className={`shrink-0 text-sm ${toneClass[s.tone]}`}>{s.text}</span>
                <span aria-hidden="true" className={`w-3 shrink-0 text-cream/45 transition-transform ${expanded ? "rotate-90" : ""}`}>›</span>
              </button>
              {expanded && <Details r={r} phase={phase} run={run} onRescue={onRescue} />}
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="py-8 text-center text-cream/70">No players match.</p>}
    </div>
  );
}

function Details({ r, phase, run, onRescue }: { r: HostRow; phase: Phase; run: Run; onRescue: (n: number) => void }) {
  const sb = supabase();
  const facts = [
    r.joined ? "Joined" : "Not joined",
    r.has_gift && (r.hid_gift ? "Hid their gift" : "Has not hidden their gift"),
    r.has_gift && r.level && `Hint ${r.level}/3`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-2 pb-3 pl-11 text-sm">
      <p className="break-all text-cream/65">{r.email}</p>
      <p className="text-cream/80">{facts.join(" · ")}</p>
      <div className="flex flex-wrap gap-2">
        {r.has_gift && r.number != null && phase !== "setup" && <Action onClick={() => onRescue(r.number!)}>Rescue</Action>}
        {r.has_gift && r.number != null && phase === "hunting" && !r.found_at && (
          <Action onClick={() => run(`Marked ${num(r.number)} as found`, () => sb.rpc("host_mark", { p_number: r.number, p_what: "found" }), `Mark ${num(r.number)} as found?`)}>Mark found</Action>
        )}
        {r.found_at && !r.checked_in_at && (
          <Action onClick={() => run(`Checked in ${num(r.number)}`, () => sb.rpc("host_mark", { p_number: r.number, p_what: "checkin" }), `Check in ${num(r.number)} without a photo?`)}>Check in</Action>
        )}
        {!r.has_gift && phase === "hiding" && (
          <Action onClick={() => run(`${r.name} added to the loop`, () => sb.rpc("host_insert_late", { p_id: r.id }), `Add ${r.name} to the loop? One Santa's target number will change and they'll be told to relabel their gift.`)}>Add to loop</Action>
        )}
        <Action danger onClick={() =>
          phase === "setup" || !r.has_gift
            ? run(`Removed ${r.name}`, () => sb.from("participants").delete().eq("id", r.id), `Remove ${r.name} from the guest list?`)
            : run(`Removed ${r.name}; the loop was reconnected`, () => sb.rpc("host_remove_player", { p_id: r.id }), `Remove ${r.name} (no-show)? Their Santa's gift goes to the next person instead.`)
        }>Remove</Action>
      </div>
    </div>
  );
}

function Action({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={`min-h-11 rounded-lg border px-3 font-semibold ${danger ? "ml-auto border-transparent text-[#ffb3bf] hover:bg-berry/20" : "border-cream/30 hover:bg-cream/10"}`}>
      {children}
    </button>
  );
}
