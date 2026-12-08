"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Mail, MailPlus, RefreshCw, Send, Sparkles, UserCheck, UserPlus } from "lucide-react";
import { errorText, supabase } from "@/lib/supabase";
import type { HostRow } from "@/lib/types";
import { Button } from "@/components/ui";

type Msg = (m: { tone: "ok" | "error"; text: string }) => void;
type Status = "joined" | "failed" | "sent" | "new";

const BATCH = 5;

export function inviteStatus(r: HostRow): Status {
  if (r.joined) return "joined";
  if (r.invite_error) return "failed";
  if (r.invited_at) return "sent";
  return "new";
}

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Add guests, see who was invited, who is new, who couldn't be reached, and send in small batches. */
export function Guests({ rows, onDone, setMsg }: { rows: HostRow[]; onDone: () => Promise<void> | void; setMsg: Msg }) {
  const [filter, setFilter] = useState<Status | "all">("all");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [sending, setSending] = useState<Set<string>>(new Set());

  const by = (s: Status) => rows.filter((r) => inviteStatus(r) === s);
  const fresh = by("new");
  const failed = by("failed");

  /** Sends in batches; a failed batch or guest is recorded and the rest carry on. */
  async function invite(list: HostRow[]) {
    if (!list.length) return;
    const { data } = await supabase().auth.getSession();
    const token = data.session?.access_token;
    let sent = 0;
    const problems: string[] = [];
    setProgress({ done: 0, total: list.length });
    setSending(new Set(list.map((r) => r.id)));
    for (let i = 0; i < list.length; i += BATCH) {
      const batch = list.slice(i, i + BATCH);
      try {
        const res = await fetch("/api/invite", {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify({ ids: batch.map((r) => r.id) }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          // A setup problem (e.g. Gmail login) affects every batch: stop and say why.
          if (res.status === 500 || res.status === 502 || res.status === 403) {
            setMsg({ tone: "error", text: json.error ?? "Could not send invites." });
            break;
          }
          problems.push(...batch.map((r) => r.email));
        } else {
          sent += json.sent ?? 0;
          for (const r of json.results ?? []) if (!r.ok) problems.push(`${r.email} (${r.error})`);
        }
      } catch (e) {
        problems.push(...batch.map((r) => `${r.email} (${errorText(e)})`));
      }
      setProgress({ done: Math.min(list.length, i + BATCH), total: list.length });
      await onDone();
    }
    setProgress(null);
    setSending(new Set());
    if (sent || problems.length) {
      setMsg({
        tone: problems.length ? "error" : "ok",
        text: `Sent ${sent} invite${sent === 1 ? "" : "s"}.${problems.length ? ` ${problems.length} couldn't be sent: ${problems.join(", ")}. They're marked in the list, retry any time.` : ""}`,
      });
    }
    await onDone();
  }

  const shown = filter === "all" ? rows : by(filter);
  const tabs: [Status | "all", string, number][] = [
    ["all", "All", rows.length],
    ["new", "Not sent", fresh.length],
    ["sent", "Invited", by("sent").length],
    ["failed", "Failed", failed.length],
    ["joined", "Joined", by("joined").length],
  ];

  return (
    <div className="flex flex-col gap-6">
      <GuestImport rows={rows} onDone={onDone} setMsg={setMsg} />

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-bold"><Mail size={22} className="text-gold" aria-hidden="true" /> Invitations</h2>
        <p className="text-sm text-cream/75">
          A friendly email with a button to open the site. No login code inside: guests sign in with their own email and get a code then.
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="gold" disabled={!!progress || fresh.length === 0} onClick={() => invite(fresh)}>
            <Send size={18} aria-hidden="true" /> {fresh.length ? `Invite ${fresh.length} new guest${fresh.length > 1 ? "s" : ""}` : "Everyone new is invited"}
          </Button>
          <Button variant="ghost" disabled={!!progress || failed.length === 0} onClick={() => invite(failed)}>
            <RefreshCw size={18} aria-hidden="true" /> {failed.length ? `Retry ${failed.length} failed` : "Nothing failed"}
          </Button>
        </div>

        {progress && (
          <div className="flex flex-col gap-1.5" role="status">
            <p className="flex items-center justify-between text-sm font-semibold">
              <span className="flex items-center gap-1.5"><MailPlus size={16} className="wiggle text-gold" aria-hidden="true" /> Sending…</span>
              <span className="tabular-nums text-gold">{progress.done} / {progress.total}</span>
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-cream/10"><div className="h-full rounded-full bg-gold transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} /></div>
          </div>
        )}

        <div className="flex gap-1 overflow-x-auto border-b border-cream/15 text-sm" role="group" aria-label="Filter guests">
          {tabs.map(([id, label, n]) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
              className={`-mb-px min-h-11 shrink-0 border-b-2 px-2 ${filter === id ? "border-gold font-semibold text-cream" : "border-transparent text-cream/65"}`}>
              {label} <span className="tabular-nums text-cream/55">{n}</span>
            </button>
          ))}
        </div>

        <ul className="divide-y divide-cream/10">
          {shown.map((r) => (
            <GuestRow key={r.id} r={r} busy={sending.has(r.id)} disabled={!!progress} onSend={() => invite([r])} />
          ))}
        </ul>
        {shown.length === 0 && <p className="py-6 text-center text-sm text-cream/60">Nobody here.</p>}
      </section>
    </div>
  );
}

function GuestRow({ r, busy, disabled, onSend }: { r: HostRow; busy: boolean; disabled: boolean; onSend: () => void }) {
  const s = inviteStatus(r);
  const chip = {
    joined: { icon: UserCheck, cls: "bg-[#2f7a55]/40 text-[#b6f0cf]", text: "Joined" },
    failed: { icon: AlertTriangle, cls: "bg-berry/25 text-[#ffc2cc]", text: "Failed" },
    sent: { icon: CheckCircle2, cls: "bg-gold/20 text-gold", text: "Invited" },
    new: { icon: Sparkles, cls: "bg-cream/10 text-cream/80", text: "Not sent" },
  }[s];
  const detail = s === "failed" ? r.invite_error
    : s === "sent" && r.invited_at ? `Sent ${when(r.invited_at)}`
    : s === "joined" ? (r.invited_at ? `Invited ${when(r.invited_at)}` : "Signed in")
    : `Added ${when(r.added_at)}`;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{r.name}</p>
        <p className="truncate text-xs text-cream/55">{r.email}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${chip.cls}`}>
          <chip.icon size={13} aria-hidden="true" /> {chip.text}
        </span>
        <span className={`flex max-w-[180px] items-center gap-1 truncate text-[11px] ${s === "failed" ? "text-[#ffc2cc]" : "text-cream/50"}`}>
          {s !== "failed" && <Clock size={11} aria-hidden="true" />} {detail}
        </span>
      </div>
      {s !== "joined" && (
        <button type="button" disabled={disabled} onClick={onSend} aria-label={`${s === "new" ? "Send" : "Resend"} invite to ${r.name}`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cream/30 hover:bg-cream/10 disabled:opacity-40">
          {busy ? <MailPlus size={17} className="wiggle text-gold" aria-hidden="true" /> : s === "new" ? <Send size={17} aria-hidden="true" /> : <RefreshCw size={17} aria-hidden="true" />}
        </button>
      )}
    </li>
  );
}

/** Paste names and emails; see straight away which are new and which are already on the list. */
function GuestImport({ rows, onDone, setMsg }: { rows: HostRow[]; onDone: () => Promise<void> | void; setMsg: Msg }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const existing = new Set(rows.map((r) => r.email.toLowerCase()));

  const seen = new Set<string>();
  const parsed = text.split(/\r?\n/).map((line) => {
    const parts = line.split(/[,\t;]/).map((s) => s.trim()).filter(Boolean);
    const email = parts.find((p) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p))?.toLowerCase();
    if (!email) return null;
    const name = parts.find((p) => p.toLowerCase() !== email) || email.split("@")[0];
    const state = existing.has(email) ? "existing" : seen.has(email) ? "duplicate" : "new";
    seen.add(email);
    return { name, email, state };
  }).filter((x): x is { name: string; email: string; state: "new" | "existing" | "duplicate" } => !!x);
  const toAdd = parsed.filter((p) => p.state === "new");
  const skipped = parsed.length - toAdd.length;

  async function save() {
    setBusy(true);
    const { error } = await supabase().from("participants")
      .upsert(toAdd.map(({ name, email }) => ({ name, email })), { onConflict: "email", ignoreDuplicates: true });
    setBusy(false);
    if (error) return setMsg({ tone: "error", text: errorText(error) });
    setMsg({ tone: "ok", text: `Added ${toAdd.length} new guest${toAdd.length === 1 ? "" : "s"}.${skipped ? ` ${skipped} skipped (already on the list).` : ""} They show as "Not sent" below.` });
    setText("");
    await onDone();
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-serif text-2xl font-bold"><UserPlus size={22} className="text-gold" aria-hidden="true" /> Add guests</h2>
      <label htmlFor="guests" className="text-sm text-cream/80">One per line: <code>Name, email</code>. You can paste two columns straight from Excel or Google Sheets.</label>
      <textarea id="guests" rows={5} value={text} onChange={(e) => setText(e.target.value)}
        placeholder={"Alex Tan, alex@example.com\nJordan Lee, jordan@example.com"}
        className="rounded-2xl border-[1.5px] border-[#c9bfae] bg-white p-4 font-mono text-sm text-ink" />
      {parsed.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-xl bg-pine-dark/70 p-3 text-sm" aria-label="Preview">
          {parsed.map((p, i) => (
            <li key={`${p.email}-${i}`} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate">{p.name} <span className="text-cream/50">· {p.email}</span></span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.state === "new" ? "bg-gold/20 text-gold" : "bg-cream/10 text-cream/55"}`}>
                {p.state === "new" ? "New" : p.state === "existing" ? "Already on the list" : "Repeated"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Button className="sm:w-auto sm:self-start" disabled={busy || toAdd.length === 0} onClick={save}>
        <UserPlus size={18} aria-hidden="true" /> {toAdd.length ? `Add ${toAdd.length} new guest${toAdd.length > 1 ? "s" : ""}` : "Add guests"}
      </Button>
    </section>
  );
}
