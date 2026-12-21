"use client";

import { useEffect, useRef, useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { createMessageSync } from "@/lib/chat-sync";
import { useDemo } from "@/lib/demo";
import { Icon } from "./ui";

type Msg = { id: number; role: "santa" | "hunter" | "host" | "system"; body: string; created_at: string };

const quick = [
  { label: "Hot", text: "Hot! You are burning up.", icon: "flame" as const, color: "text-[#ff8a6a]" },
  { label: "Warm", text: "Warm… keep going.", icon: "sun" as const, color: "text-gold" },
  { label: "Cold", text: "Brrr. Ice cold. Turn around.", icon: "snow" as const, color: "text-[#9fd3ff]" },
];

/**
 * Anonymous chat for one gift. `as` is the caller's role in this thread.
 * Neither side ever sees a name: just "Secret Santa" and "Hunter #NN".
 */
export function Chat({ threadId, as, otherLabel, meLabel, enabled, disabledText, onSeen }: {
  threadId: string;
  as: "santa" | "hunter";
  otherLabel: string;
  meLabel: string;
  enabled: boolean;
  disabledText: string;
  /** Called with the newest message id shown, so the nav can clear its unread dot. */
  onSeen?: (thread: string, id: number) => void;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const demo = useDemo();
  const shown = demo ? (demo.messages[threadId] ?? []) : msgs;

  useEffect(() => {
    if (demo) return; // host walkthrough: made-up messages, no database
    const sb = supabase();
    let live = true;
    const sync = createMessageSync<Msg>(async (after) => {
      const { data, error } = await sb.from("messages").select("id, role, body, created_at")
        .eq("thread_id", threadId).gt("id", after).order("id").limit(200);
      if (error) throw error;
      return data as Msg[];
    }, setMsgs, (error) => setSyncError(error ? errorText(error) : null));
    const ch = sb
      .channel(`thread-${threadId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `thread_id=eq.${threadId}` }, (p) => {
        const m = p.new as Msg;
        if (!live) return;
        sync.add([m]);
        if (m.role !== as && "vibrate" in navigator) navigator.vibrate?.(120);
      })
      .subscribe((status) => { if (status === "SUBSCRIBED") void sync.refresh(); });
    const refresh = () => { void sync.refresh(); };
    const visible = () => { if (document.visibilityState === "visible") refresh(); };
    refresh();
    const poll = setInterval(refresh, 8000);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", visible);
    return () => {
      live = false;
      sync.stop();
      clearInterval(poll);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", visible);
      sb.removeChannel(ch);
    };
  }, [threadId, as, demo]);

  // Braces matter: newer browsers return a Promise from scrollIntoView, and an
  // effect must not return anything except a cleanup function.
  useEffect(() => {
    if (msgs.length) endRef.current?.scrollIntoView({ block: "nearest" });
  }, [msgs.length]);

  const newest = msgs.length ? msgs[msgs.length - 1].id : 0;
  useEffect(() => {
    if (newest) onSeen?.(threadId, newest);
  }, [newest, threadId, onSeen]);

  async function send(text: string) {
    const body = text.trim();
    if (!body) return;
    setErr(null);
    setDraft("");
    const { error } = await supabase().rpc("send_message", { p_as: as, p_body: body });
    if (error) {
      setErr(errorText(error));
      setDraft(body);
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-label={`Chat with ${otherLabel}`}>
      <div className="flex flex-col gap-2">
        {shown.length === 0 && <p className="text-sm text-cream/70">No messages yet.</p>}
        {shown.map((m) => {
          if (m.role === "system")
            return <p key={m.id} className="self-center px-2 text-center text-[13px] text-cream/75">{m.body}</p>;
          const mine = m.role === as;
          const who = mine ? meLabel : m.role === "host" ? "Host" : otherLabel;
          return (
            <div key={m.id} className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug ${mine ? "self-end rounded-br-sm bg-berry text-white" : m.role === "host" ? "self-start rounded-bl-sm bg-gold text-[#1b140a]" : "self-start rounded-bl-sm bg-cream text-ink"}`}>
              <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wide opacity-80">{who}</span>
              {m.body}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {!enabled ? (
        <p className="text-sm text-cream/70">{disabledText}</p>
      ) : (
        <>
          {as === "santa" && (
            <div className="flex gap-2">
              {quick.map((q) => (
                <button key={q.label} onClick={() => send(q.text)} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-cream/35 bg-cream/5 text-sm font-semibold hover:bg-cream/15">
                  <Icon name={q.icon} size={18} className={q.color} />
                  {q.label}
                </button>
              ))}
            </div>
          )}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
            <label className="sr-only" htmlFor={`chat-${as}`}>Message {otherLabel}</label>
            <input id={`chat-${as}`} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500}
              placeholder={as === "santa" ? "Reply in riddles…" : "Ask a yes / no question…"}
              className="min-h-12 flex-1 rounded-xl border-[1.5px] border-[#c9bfae] bg-white px-4 text-base text-ink" />
            <button aria-label="Send" className="flex h-12 w-12 items-center justify-center rounded-xl bg-berry text-white hover:bg-berry-dark">
              <Icon name="send" size={20} />
            </button>
          </form>
          {(err || syncError) && <p role="alert" className="text-sm text-[#ffc2cc]">{err || syncError}</p>}
        </>
      )}
    </section>
  );
}
