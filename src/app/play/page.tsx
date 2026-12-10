"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { rememberPendingQuery, takePendingQuery, useSession } from "@/lib/useAuth";
import { useGame, useNow } from "@/lib/useGame";
import { num } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { Icon, Notice, Snow, Spinner } from "@/components/ui";
import { HomeTab } from "@/components/play/HomeTab";
import { GiftTab } from "@/components/play/GiftTab";
import { HideTab } from "@/components/play/HideTab";
import { TreeTab } from "@/components/play/TreeTab";
import { DrawReveal } from "@/components/play/DrawReveal";
import type { Tab } from "@/lib/types";
import { Check, Eye, EyeOff } from "lucide-react";
import { Lights } from "@/components/Festive";
import { stepsDone } from "@/lib/steps";
import { playerChecklist } from "@/lib/checklist";
import { Reminder } from "@/components/play/Reminder";

const TABS: Tab[] = ["home", "gift", "hide", "tree"];

export default function PlayPage() {
  const router = useRouter();
  const session = useSession();
  const userId = session?.user.id;
  const { state, wall, error, refresh, offset } = useGame(!!session);
  const now = useNow(offset);
  const [tab, setTab] = useState<Tab>("home");
  const [deep, setDeep] = useState<{ t?: string; c?: string }>({});
  const [showReveal, setShowReveal] = useState(false);
  const privacy = usePrivacyEye();

  // Signed out → login, but remember a scanned QR so it still works afterwards.
  useEffect(() => {
    if (session === null) {
      rememberPendingQuery();
      router.replace("/login");
    }
  }, [session, router]);

  // Deep links from QR codes: /play?tab=gift&t=HOLLY-123 or /play?tab=tree&c=AB12CD34
  useEffect(() => {
    if (!userId) return;
    const q = takePendingQuery();
    const t = q.get("tab") as Tab | null;
    /* eslint-disable react-hooks/set-state-in-effect -- reading the URL once on arrival */
    if (t && TABS.includes(t)) setTab(t);
    setDeep({ t: q.get("t") ?? undefined, c: q.get("c") ?? undefined });
    /* eslint-enable react-hooks/set-state-in-effect */
    if (window.location.search) window.history.replaceState(null, "", "/play");
  }, [userId]);

  useEffect(() => {
    if (!state) return;
    if (!state.invited) router.replace(state.is_admin ? "/host" : "/");
  }, [state, router]);

  const eventName = state?.event.name;
  useEffect(() => {
    if (eventName) document.title = eventName;
  }, [eventName]);

  // Show the draw animation once per draw, on any phone: remembered in the database,
  // with a per-account copy on this phone so it never flashes while that loads.
  const drawKey = state?.santa ? `${session?.user.id}-${state.santa.thread_id}-${state.santa.recipient_number}` : null;
  const drawSeen = state?.me?.draw_seen;
  useEffect(() => {
    if (!drawKey || drawSeen !== false || !userId) return;
    if (localStorage.getItem(`fyg-draw-seen-${userId}`) === drawKey) {
      void supabase().rpc("mark_draw_seen");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depends on localStorage
    setShowReveal(true);
    localStorage.setItem(`fyg-draw-seen-${userId}`, drawKey);
    void supabase().rpc("mark_draw_seen");
  }, [drawKey, drawSeen, userId]);

  // Pop up what's left to do: once each time the app is opened, and again when the event moves on.
  const [remindClosed, setRemindClosed] = useState<string | null>(null);
  const phaseNow = state?.event.phase;
  const remindKey = userId && phaseNow ? `fyg-remind-${userId}-${phaseNow}` : null;
  const [remindSeen, setRemindSeen] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depends on sessionStorage
    if (remindKey) setRemindSeen(sessionStorage.getItem(remindKey));
  }, [remindKey]);

  // Newest chat message each thread has shown on this phone, for unread dots.
  const [seen, setSeen] = useState<Record<string, number>>({});
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from localStorage
    try { setSeen(JSON.parse(localStorage.getItem("fyg-chat-seen") ?? "{}")); } catch { /* ignore */ }
  }, []);
  const onSeen = useCallback((thread: string, id: number) => {
    setSeen((old) => {
      if ((old[thread] ?? 0) >= id) return old;
      const next = { ...old, [thread]: id };
      localStorage.setItem("fyg-chat-seen", JSON.stringify(next));
      return next;
    });
  }, []);

  if (!session || !state) return error ? <div className="p-6"><Notice tone="error">{error}</Notice></div> : <Spinner />;
  if (!state.invited) return <Spinner />;

  const phase = state.event.phase;
  const unread = (job?: { thread_id: string; last_in: number | null } | null) =>
    !!job?.last_in && job.last_in > (seen[job.thread_id] ?? 0);
  const dots: Record<Tab, boolean> = {
    home: false,
    gift: (phase === "hunting" && !!state.hunter && !state.hunter.found_at) || unread(state.hunter),
    hide: (!!state.santa && !state.santa.hidden_at && (phase === "hiding" || phase === "hunting")) || unread(state.santa),
    tree: !!state.hunter?.found_at && !state.hunter.checked_in_at,
  };
  const done = stepsDone(state);
  const lists = playerChecklist(state);
  const pending = phase === "ended" ? [] : [...lists.hunter, ...lists.santa].filter((s) => !s.done && !s.optional);
  const showRemind = !!remindKey && remindSeen === null && remindClosed !== remindKey && !showReveal && pending.length > 0;
  const closeRemind = () => {
    if (remindKey) sessionStorage.setItem(remindKey, "1");
    setRemindClosed(remindKey);
  };
  const go = (t: Tab, target?: string) => {
    setTab(t);
    if (!target) return window.scrollTo({ top: 0 });
    // Wait for the tab to render, then bring the field into view and put the cursor in it.
    setTimeout(() => {
      const el = document.getElementById(target);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
    }, 60);
  };

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col"
      data-hide-numbers={privacy.hidden} data-peeking={privacy.peeking} {...privacy.peekHandlers}>
      <Snow />
      <header className="sticky top-0 z-20 flex min-h-15 flex-wrap items-center justify-between gap-2 border-b border-cream/10 bg-pine/95 px-5 py-3 backdrop-blur">
        <span className="min-w-0 truncate font-serif text-xl font-bold">{state.event.name}</span>
        {state.me?.number != null && (
          <div className="flex items-center gap-2">
          <p className="flex items-center gap-1.5" aria-label={`You are ${num(state.me.number)}${state.santa ? `, you buy for ${num(state.santa.recipient_number)}` : ""}`}>
            <span className="flex items-baseline gap-1 rounded-lg bg-pine-light/70 px-2 py-1">
              <strong className="secret font-serif text-lg leading-none text-gold">{num(state.me.number)}</strong>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/75">You are</span>
            </span>
            {state.santa && (
              <>
                <span aria-hidden="true" className="text-cream/50">→</span>
                <span className="flex items-baseline gap-1 rounded-lg bg-berry px-2 py-1">
                  <strong className="secret font-serif text-lg leading-none text-white">{num(state.santa.recipient_number)}</strong>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">You buy for</span>
                </span>
              </>
            )}
          </p>
          <button type="button" onClick={privacy.toggle} aria-pressed={privacy.hidden}
            aria-label={privacy.hidden ? "Show my numbers" : "Hide my numbers"}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors ${privacy.hidden ? "border-cream bg-cream text-pine" : "border-cream/30 hover:bg-cream/10"}`}>
            {privacy.hidden ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
          </button>
          </div>
        )}
      </header>
      <Lights />
      {privacy.toast && (
        <p role="status" className="toast-in fixed left-1/2 top-20 z-40 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-cream px-4 py-2 text-[13px] font-semibold text-ink shadow-xl">
          {privacy.hidden
            ? <><EyeOff size={15} aria-hidden="true" /> Numbers hidden · hold one to peek</>
            : <><Eye size={15} aria-hidden="true" /> Numbers showing</>}
        </p>
      )}

      {/* no z-index here: it would trap bottom sheets underneath the nav bar */}
      <main className="relative flex flex-1 flex-col gap-5 px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5">
        {error && <Notice tone="error">Connection trouble: {error}</Notice>}
        {tab === "home" && <HomeTab state={state} wall={wall} now={now} go={go} refresh={refresh} />}
        {tab === "gift" && <GiftTab key={state.hunter?.thread_id} state={state} now={now} go={go} refresh={refresh} initialCode={deep.t} onSeen={onSeen} />}
        {tab === "hide" && <HideTab key={drawKey} state={state} now={now} refresh={refresh} onSeen={onSeen} />}
        {tab === "tree" && <TreeTab key={state.hunter?.thread_id} state={state} wall={wall} refresh={refresh} go={go} />}
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 mx-auto flex h-[calc(76px+env(safe-area-inset-bottom))] max-w-md border-t border-cream/10 bg-pine-dark px-1.5 pb-[calc(8px+env(safe-area-inset-bottom))]">
        {([
          ["home", "Home", "home"],
          ["hide", state.santa ? <>Hide for <span className="secret">{num(state.santa.recipient_number)}</span></> : "Hide", "gift"],
          ["gift", "Find Mine", "search"],
          ["tree", "Tree", "tree"],
        ] as [Tab, React.ReactNode, "home" | "search" | "gift" | "tree"][]).map(([id, label, icon], i) => (
          <button key={id} onClick={() => go(id)} aria-current={tab === id ? "page" : undefined}
            className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${tab === id ? "text-gold" : "text-cream/70"}`}>
            {dots[id] && <span className="absolute right-[calc(50%-18px)] top-2.5 h-2.5 w-2.5 rounded-full border-2 border-pine-dark bg-berry" aria-label="needs attention" />}
            {tab === id && <span aria-hidden="true" className="absolute inset-x-5 -top-px h-0.5 bg-gold" />}
            <span className={`relative ${dots[id] ? "wiggle" : ""}`}>
              <Icon name={icon} size={24} />
            </span>
            <span className="flex items-center gap-1">
              <span aria-hidden="true" className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${done[i] ? "bg-gold text-[#1b140a]" : tab === id ? "bg-cream text-pine" : "bg-cream/15"}`}>
                {done[i] ? <Check size={11} strokeWidth={4} /> : i + 1}
              </span>
              {label}
              {done[i] && <span className="sr-only">(done)</span>}
            </span>
          </button>
        ))}
      </nav>

      {showRemind && <Reminder steps={pending} phase={phase} go={go} refresh={refresh} onClose={closeRemind} />}

      {showReveal && state.santa && state.me?.number != null && (
        <DrawReveal me={state.me.number} santaFor={state.santa.recipient_number}
          onDone={() => { setShowReveal(false); go("home"); }} />
      )}
    </div>
  );
}

/**
 * Privacy eye: blur every number marked `.secret` so nobody reads them over your shoulder.
 * The choice is remembered on this phone. Holding a blurred number shows them all until you let go.
 */
function usePrivacyEye() {
  const [hidden, setHidden] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [toast, setToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from localStorage
    try { setHidden(localStorage.getItem("fyg-hide-numbers") === "1"); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!peeking) return;
    const stop = () => setPeeking(false);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
    };
  }, [peeking]);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const toggle = () => {
    const next = !hidden;
    setHidden(next);
    try { localStorage.setItem("fyg-hide-numbers", next ? "1" : "0"); } catch { /* ignore */ }
    setToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(false), 1800);
  };

  const peekHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (hidden && (e.target as HTMLElement).closest(".secret")) setPeeking(true);
    },
    // Holding a number would otherwise open the copy / look-up menu on phones.
    onContextMenu: (e: React.MouseEvent) => {
      if (hidden && (e.target as HTMLElement).closest(".secret")) e.preventDefault();
    },
  };

  return { hidden, peeking, toast, toggle, peekHandlers };
}
