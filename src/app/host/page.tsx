"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useAuth";
import { errorText, supabase } from "@/lib/supabase";
import type { EventInfo, HostRow } from "@/lib/types";
import { Button, Notice, Spinner } from "@/components/ui";
import { PlayerList } from "@/components/host/PlayerList";
import { RescuePanel } from "@/components/host/RescuePanel";
import { GameControls, StatTile } from "@/components/host/Controls";
import { BookOpen, CheckCircle2, Crown, Gift, LogOut, QrCode, ScanLine, Settings as SettingsIcon, TreePine, UserPlus, Users } from "lucide-react";

type Ev = EventInfo & { id: number };

export default function HostPage() {
  const router = useRouter();
  const session = useSession();
  const [ev, setEv] = useState<Ev | null>(null);
  const [rows, setRows] = useState<HostRow[]>([]);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rescue, setRescue] = useState<number | null>(null);
  const [section, setSection] = useState<"Players" | "Guests" | "Settings">("Players");
  const [pending, setPending] = useState<{ text: string; yes: () => void } | null>(null);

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

  const cancelRef = useRef<() => void>(() => {});

  async function run(label: string, fn: () => PromiseLike<{ error: unknown }>, confirmText?: string) {
    // An in-page dialog: some embedded browsers silently cancel window.confirm().
    if (confirmText && !(await new Promise<boolean>((resolve) => {
      setPending({ text: confirmText, yes: () => resolve(true) });
      cancelRef.current = () => resolve(false);
    }))) return;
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
  const stats = {
    total: rows.length,
    joined: rows.filter((r) => r.joined).length,
    hidden: rows.filter((r) => r.hid_gift).length,
    found: rows.filter((r) => r.found_at).length,
    checked: rows.filter((r) => r.checked_in_at).length,
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="bob flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold text-[#1b140a] shadow-lg"><Crown size={24} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-widest text-gold">Host dashboard</p>
            <h1 className="truncate font-serif text-2xl font-bold leading-tight">{ev.name}</h1>
          </div>
          <button onClick={() => supabase().auth.signOut().then(() => router.replace("/login"))} aria-label="Sign out"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-cream/70 hover:bg-cream/10">
            <LogOut size={19} aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link href="/wall" target="_blank" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-berry font-semibold text-white shadow hover:bg-berry-dark">
            <TreePine size={18} aria-hidden="true" /> Open big screen
          </Link>
          <Link href="/guide" target="_blank" className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-cream/30 font-semibold hover:bg-cream/10">
            <BookOpen size={18} aria-hidden="true" /> Player guide
          </Link>
        </div>
      </header>

      {msg && (
        <p role={msg.tone === "error" ? "alert" : "status"} className={`pop flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${msg.tone === "error" ? "bg-berry/20 text-[#ffc2cc]" : "bg-gold/15 text-gold"}`}>
          {msg.tone === "ok" && <CheckCircle2 size={18} aria-hidden="true" />} {msg.text}
        </p>
      )}

      <GameControls phase={phase} rows={rows} run={run} />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" aria-label="Numbers">
        <StatTile icon={Users} label="Joined" value={stats.joined} total={stats.total} />
        <StatTile icon={QrCode} label="Cards hidden" value={stats.hidden} total={stats.total} />
        <StatTile icon={ScanLine} label="Cards found" value={stats.found} total={stats.total} />
        <StatTile icon={Gift} label="Gifts claimed" value={stats.checked} total={stats.total} />
      </div>

      <nav className="flex gap-1 rounded-lg bg-pine-dark p-1" aria-label="Sections">
        {([["Players", Users], ["Guests", UserPlus], ["Settings", SettingsIcon]] as const).map(([t, I]) => (
          <button key={t} type="button" aria-current={section === t ? "page" : undefined} onClick={() => setSection(t)}
            className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md text-sm font-semibold transition-colors ${section === t ? "bg-cream text-ink" : "text-cream/70 hover:bg-cream/10"}`}>
            <I size={16} aria-hidden="true" /> {t}
          </button>
        ))}
      </nav>

      {section === "Players" && <PlayerList rows={rows} phase={phase} run={run} onRescue={setRescue} />}
      {section === "Guests" && (
        <>
          <GuestImport onDone={load} setMsg={setMsg} />
          <InviteBox rows={rows} setMsg={setMsg} />
        </>
      )}
      {section === "Settings" && <Settings ev={ev} onSaved={load} setMsg={setMsg} />}

      {pending && (
        <ConfirmDialog
          text={pending.text}
          onYes={() => { setPending(null); pending.yes(); }}
          onNo={() => { setPending(null); cancelRef.current(); }}
        />
      )}
      {rescue != null && <RescuePanel number={rescue} onClose={() => setRescue(null)} onChanged={load} />}
    </main>
  );
}

function ConfirmDialog({ text, onYes, onNo }: { text: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04100c]/80 p-4">
      <div role="alertdialog" aria-modal="true" onKeyDown={(e) => { if (e.key === "Escape") onNo(); }} aria-label="Please confirm" className="flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-cream p-6 text-ink">
        <p className="text-base">{text}</p>
        <Button onClick={onYes}>Yes, do it</Button>
        <Button autoFocus variant="line" onClick={onNo}>Cancel</Button>
      </div>
    </div>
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
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">Where QR cards can be hidden<textarea rows={2} className={`${input} py-2`} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} placeholder="e.g. 5th floor only, except toilets and the office workspace" /></label>
        <label className="flex flex-col gap-1 text-sm">Hint 2 unlocks after (min)<input type="number" min={1} className={input} value={f.hint2_after_min} onChange={(e) => setF({ ...f, hint2_after_min: Number(e.target.value) })} /></label>
        <label className="flex flex-col gap-1 text-sm">Hint 3 unlocks after (min)<input type="number" min={1} className={input} value={f.hint3_after_min} onChange={(e) => setF({ ...f, hint3_after_min: Number(e.target.value) })} /></label>
      </div>
      <Button className="sm:w-auto sm:self-start">Save settings</Button>
    </form>
  );
}
