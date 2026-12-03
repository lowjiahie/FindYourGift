"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useAuth";
import { errorText, supabase } from "@/lib/supabase";
import { num, phaseLabel } from "@/lib/format";
import type { EventInfo, HostRow } from "@/lib/types";
import { Button, Eyebrow, Icon, Notice, Spinner } from "@/components/ui";
import { RescuePanel } from "@/components/host/RescuePanel";

type Ev = EventInfo & { id: number };

export default function HostPage() {
  const router = useRouter();
  const session = useSession();
  const [ev, setEv] = useState<Ev | null>(null);
  const [rows, setRows] = useState<HostRow[]>([]);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rescue, setRescue] = useState<number | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const [e, o] = await Promise.all([sb.from("event").select("*").eq("id", 1).single(), sb.rpc("host_overview")]);
    if (o.error) {
      setAllowed(false);
      return;
    }
    setAllowed(true);
    setEv(e.data as Ev);
    setRows(o.data as HostRow[]);
  }, []);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [session, router, load]);

  async function run(label: string, fn: () => PromiseLike<{ error: unknown }>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setMsg(null);
    const { error } = await fn();
    if (error) setMsg({ tone: "error", text: errorText(error) });
    else setMsg({ tone: "ok", text: label });
    await load();
  }

  if (allowed === false)
    return (
      <main className="mx-auto flex max-w-md flex-1 flex-col justify-center gap-4 p-6">
        <Notice tone="error">This account is not a host. Add its email to the admins table (see README).</Notice>
        <Button variant="ghost" onClick={() => supabase().auth.signOut().then(() => router.replace("/login"))}>Sign out</Button>
      </main>
    );
  if (!ev) return <Spinner />;

  const phase = ev.phase;
  const inLoop = rows.filter((r) => r.has_gift);
  const stats = {
    total: rows.length,
    joined: rows.filter((r) => r.joined).length,
    hidden: rows.filter((r) => r.hid_gift).length,
    found: rows.filter((r) => r.found_at).length,
    checked: rows.filter((r) => r.checked_in_at).length,
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Host dashboard · {phaseLabel[phase]}</Eyebrow>
          <h1 className="mt-1 font-serif text-4xl font-bold">{ev.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/wall" target="_blank" className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-gold px-4 font-semibold text-[#1b140a]">
            <Icon name="tree" size={18} /> Open the big screen
          </Link>
          <button onClick={() => supabase().auth.signOut().then(() => router.replace("/login"))} className="min-h-11 rounded-2xl border border-cream/40 px-4 text-sm font-semibold">
            Sign out
          </button>
        </div>
      </header>

      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Numbers">
        {[
          ["Guests", stats.total],
          ["Joined", stats.joined],
          ["Gifts hidden", stats.hidden],
          ["Found", stats.found],
          ["Checked in", stats.checked],
        ].map(([l, v]) => (
          <div key={l} className="rounded-2xl bg-cream/5 p-4">
            <p className="font-serif text-3xl font-bold text-gold">{v}</p>
            <p className="text-sm text-cream/75">{l}</p>
          </div>
        ))}
      </section>

      <GameControls phase={phase} rows={rows} run={run} />

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-2xl font-bold">Players</h2>
        <p className="text-sm text-cream/75">
          Status by number only. Who is Santa for whom is never shown here, so you can play too.
        </p>
        <div className="overflow-x-auto rounded-2xl border border-cream/15">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-cream/5 text-xs uppercase tracking-wide text-cream/70">
              <tr>
                <th className="p-3">#</th><th className="p-3">Name</th><th className="p-3">Joined</th>
                <th className="p-3">Hid their gift</th><th className="p-3">Their gift</th><th className="p-3">Hint</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-cream/10">
                  <td className="p-3 font-serif text-lg font-bold text-gold">{num(r.number)}</td>
                  <td className="p-3">
                    <p className="font-semibold">{r.name}{r.is_me && <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold">you</span>}</p>
                    <p className="text-xs text-cream/60">{r.email}</p>
                  </td>
                  <td className="p-3">{r.joined ? "Yes" : <span className="text-cream/60">Not yet</span>}</td>
                  <td className="p-3">{!r.has_gift ? "–" : r.hid_gift ? "Yes" : <span className="text-[#ffc2cc]">Not yet</span>}</td>
                  <td className="p-3">
                    {!r.has_gift ? <span className="text-cream/60">Not in the loop</span>
                      : r.checked_in_at ? "Checked in"
                      : r.found_at ? "Found"
                      : phase === "hunting" ? "Searching"
                      : r.gift_ready ? "Hidden" : "Waiting"}
                  </td>
                  <td className="p-3">{r.level ? `${r.level}/3` : "–"}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {r.has_gift && r.number != null && phase !== "setup" && (
                        <SmallBtn onClick={() => setRescue(r.number)}>Rescue</SmallBtn>
                      )}
                      {r.has_gift && r.number != null && phase === "hunting" && !r.found_at && (
                        <SmallBtn onClick={() => run(`Marked ${num(r.number)} as found`, () => supabase().rpc("host_mark", { p_number: r.number, p_what: "found" }), `Mark ${num(r.number)} as found?`)}>Mark found</SmallBtn>
                      )}
                      {r.found_at && !r.checked_in_at && (
                        <SmallBtn onClick={() => run(`Checked in ${num(r.number)}`, () => supabase().rpc("host_mark", { p_number: r.number, p_what: "checkin" }), `Check in ${num(r.number)} without a photo?`)}>Check in</SmallBtn>
                      )}
                      {!r.has_gift && phase === "hiding" && (
                        <SmallBtn onClick={() => run(`${r.name} added to the loop`, () => supabase().rpc("host_insert_late", { p_id: r.id }), `Add ${r.name} to the loop? One Santa's target number will change and they'll be told to relabel their gift.`)}>Add to loop</SmallBtn>
                      )}
                      <SmallBtn danger onClick={() =>
                        phase === "setup" || !r.has_gift
                          ? run(`Removed ${r.name}`, () => supabase().from("participants").delete().eq("id", r.id), `Remove ${r.name} from the guest list?`)
                          : run(`Removed ${r.name}; the loop was reconnected`, () => supabase().rpc("host_remove_player", { p_id: r.id }), `Remove ${r.name} (no-show)? Their Santa's gift goes to the next person instead.`)
                      }>Remove</SmallBtn>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={7} className="p-6 text-center text-cream/70">No guests yet. Add them below.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {inLoop.length > 0 && phase !== "setup" && (
          <p className="text-xs text-cream/60">{inLoop.length} players in the loop.</p>
        )}
      </section>

      <GuestImport onDone={load} setMsg={setMsg} />
      <InviteBox rows={rows} setMsg={setMsg} />
      <Settings ev={ev} onSaved={load} setMsg={setMsg} />

      {rescue != null && <RescuePanel number={rescue} onClose={() => setRescue(null)} onChanged={load} />}
    </main>
  );
}

function SmallBtn({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold ${danger ? "border border-berry/60 text-[#ffc2cc] hover:bg-berry/20" : "bg-cream/10 hover:bg-cream/20"}`}>
      {children}
    </button>
  );
}

type Run = (label: string, fn: () => PromiseLike<{ error: unknown }>, confirmText?: string) => Promise<void>;

function GameControls({ phase, rows, run }: { phase: string; rows: HostRow[]; run: Run }) {
  const [onlyJoined, setOnlyJoined] = useState(false);
  const sb = supabase();
  const notJoined = rows.filter((r) => !r.joined).length;
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-cream p-6 text-ink">
      <h2 className="font-serif text-2xl font-bold">Game controls</h2>
      <ol className="grid gap-3 sm:grid-cols-4">
        {[
          ["setup", "1. Guests join"],
          ["hiding", "2. Hide gifts"],
          ["hunting", "3. Hunt"],
          ["ended", "4. Finished"],
        ].map(([p, l]) => (
          <li key={p} className={`rounded-xl px-3 py-2 text-sm font-semibold ${phase === p ? "bg-berry text-white" : "bg-pine/5 text-ink-soft"}`}>{l}</li>
        ))}
      </ol>

      {phase === "setup" && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-soft">The draw gives everyone a random number and one number to be Santa for, in a single loop: nobody gets themselves and nobody swaps with each other.</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyJoined} onChange={(e) => setOnlyJoined(e.target.checked)} className="h-5 w-5" />
            Only include people who have joined ({notJoined} haven&apos;t; they will be removed from the list)
          </label>
          <Button onClick={() => run("Draw done! Everyone now sees their numbers.", () => sb.rpc("host_draw", { p_only_joined: onlyJoined }), "Run the draw now? Everyone's numbers appear on their phones.")}>
            Run the draw
          </Button>
        </div>
      )}
      {phase === "hiding" && (
        <Button onClick={() => run("The hunt is on!", () => sb.rpc("host_set_phase", { p_phase: "hunting" }), "Start the hunt? Every sticky note unlocks right now.")}>
          Start the hunt
        </Button>
      )}
      {phase === "hunting" && (
        <Button variant="line" onClick={() => run("Event finished.", () => sb.rpc("host_set_phase", { p_phase: "ended" }), "End the event? Chats close and the big screen shows the finale.")}>
          End the event
        </Button>
      )}
      {phase !== "setup" && (
        <button onClick={() => run("Game reset. Numbers, gifts and chats are cleared.", () => sb.rpc("host_reset_game"), "Reset the whole game? This deletes all numbers, sticky notes, chats and check-ins. Guests stay on the list. This cannot be undone.")}
          className="self-start text-sm font-semibold text-berry-dark underline">
          Reset the game (for testing)
        </button>
      )}
    </section>
  );
}

function GuestImport({ onDone, setMsg }: { onDone: () => void; setMsg: (m: { tone: "ok" | "error"; text: string }) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const parsed = text.split(/\r?\n/).map((line) => {
    const parts = line.split(/[,\t;]/).map((s) => s.trim()).filter(Boolean);
    const email = parts.find((p) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p));
    const name = parts.find((p) => p !== email);
    return email ? { name: name || email.split("@")[0], email: email.toLowerCase() } : null;
  }).filter((x): x is { name: string; email: string } => !!x);

  async function save() {
    setBusy(true);
    const { error } = await supabase().from("participants").upsert(parsed, { onConflict: "email", ignoreDuplicates: true });
    setBusy(false);
    if (error) setMsg({ tone: "error", text: errorText(error) });
    else {
      setMsg({ tone: "ok", text: `Added ${parsed.length} guests.` });
      setText("");
      onDone();
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-serif text-2xl font-bold">Add guests</h2>
      <label htmlFor="guests" className="text-sm text-cream/80">One per line: <code>Name, email</code>. You can paste two columns straight from Excel or Google Sheets.</label>
      <textarea id="guests" rows={6} value={text} onChange={(e) => setText(e.target.value)}
        placeholder={"Alex Tan, alex@example.com\nJordan Lee, jordan@example.com"}
        className="rounded-2xl border-[1.5px] border-[#c9bfae] bg-white p-4 font-mono text-sm text-ink" />
      <Button className="sm:w-auto sm:self-start" disabled={busy || parsed.length === 0} onClick={save}>
        {parsed.length ? `Add ${parsed.length} guest${parsed.length > 1 ? "s" : ""}` : "Add guests"}
      </Button>
    </section>
  );
}

function InviteBox({ rows, setMsg }: { rows: HostRow[]; setMsg: (m: { tone: "ok" | "error"; text: string }) => void }) {
  const [busy, setBusy] = useState(false);
  const pending = rows.filter((r) => !r.joined).length;
  async function send() {
    setBusy(true);
    const { data } = await supabase().auth.getSession();
    const res = await fetch("/api/invite", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` }, body: "{}" });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) setMsg({ tone: "error", text: json.error ?? "Could not send invites" });
    else {
      const failed = (json.results as { ok: boolean; email: string; error?: string }[]).filter((r) => !r.ok);
      setMsg({ tone: failed.length ? "error" : "ok", text: `Sent ${json.sent} invite emails.${failed.length ? ` Failed: ${failed.map((f) => `${f.email} (${f.error})`).join(", ")}` : ""}` });
    }
  }
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-serif text-2xl font-bold">Invite emails</h2>
      <p className="text-sm text-cream/80">
        Sends an invite to everyone who hasn&apos;t joined yet ({pending}). They can also just open the site and sign in with their email to get a code.
      </p>
      <Button variant="gold" className="sm:w-auto sm:self-start" disabled={busy || pending === 0} onClick={send}>
        {busy ? "Sending…" : `Send invites to ${pending}`}
      </Button>
    </section>
  );
}

function Settings({ ev, onSaved, setMsg }: { ev: Ev; onSaved: () => void; setMsg: (m: { tone: "ok" | "error"; text: string }) => void }) {
  const [f, setF] = useState({ name: ev.name, area: ev.area ?? "", budget: ev.budget ?? "", hint2_after_min: ev.hint2_after_min ?? 15, hint3_after_min: ev.hint3_after_min ?? 30 });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase().from("event").update({ ...f, area: f.area || null, budget: f.budget || null, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) setMsg({ tone: "error", text: errorText(error) });
    else {
      setMsg({ tone: "ok", text: "Settings saved." });
      onSaved();
    }
  }
  const input = "min-h-11 rounded-xl border-[1.5px] border-[#c9bfae] bg-white px-3 text-ink";
  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <h2 className="font-serif text-2xl font-bold">Event settings</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">Event name<input className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="flex flex-col gap-1 text-sm">Gift budget<input className={input} value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} placeholder="e.g. Around RM50" /></label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">Where gifts can be hidden<input className={input} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} placeholder="e.g. 3rd floor and the lobby only" /></label>
        <label className="flex flex-col gap-1 text-sm">Hint 2 unlocks after (min)<input type="number" min={1} className={input} value={f.hint2_after_min} onChange={(e) => setF({ ...f, hint2_after_min: Number(e.target.value) })} /></label>
        <label className="flex flex-col gap-1 text-sm">Hint 3 unlocks after (min)<input type="number" min={1} className={input} value={f.hint3_after_min} onChange={(e) => setF({ ...f, hint3_after_min: Number(e.target.value) })} /></label>
      </div>
      <Button className="sm:w-auto sm:self-start">Save settings</Button>
    </form>
  );
}
