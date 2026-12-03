"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { rememberPendingQuery, takePendingQuery, useSession } from "@/lib/useAuth";
import { useGame, useNow } from "@/lib/useGame";
import { num } from "@/lib/format";
import { Icon, Notice, Snow, Spinner } from "@/components/ui";
import { HomeTab } from "@/components/play/HomeTab";
import { GiftTab } from "@/components/play/GiftTab";
import { HideTab } from "@/components/play/HideTab";
import { TreeTab } from "@/components/play/TreeTab";
import { DrawReveal } from "@/components/play/DrawReveal";
import type { Tab } from "@/lib/types";

const TABS: Tab[] = ["home", "gift", "hide", "tree"];

export default function PlayPage() {
  const router = useRouter();
  const session = useSession();
  const { state, wall, error, refresh, offset } = useGame(!!session);
  const now = useNow(offset);
  const [tab, setTab] = useState<Tab>("home");
  const [deep, setDeep] = useState<{ t?: string; c?: string }>({});
  const [showReveal, setShowReveal] = useState(false);

  // Signed out → login, but remember a scanned QR so it still works afterwards.
  useEffect(() => {
    if (session === null) {
      rememberPendingQuery();
      router.replace("/login");
    }
  }, [session, router]);

  // Deep links from QR codes: /play?tab=gift&t=HOLLY-123 or /play?tab=tree&c=AB12CD34
  useEffect(() => {
    if (!session) return;
    const q = takePendingQuery();
    const t = q.get("tab") as Tab | null;
    /* eslint-disable react-hooks/set-state-in-effect -- reading the URL once on arrival */
    if (t && TABS.includes(t)) setTab(t);
    setDeep({ t: q.get("t") ?? undefined, c: q.get("c") ?? undefined });
    /* eslint-enable react-hooks/set-state-in-effect */
    if (window.location.search) window.history.replaceState(null, "", "/play");
  }, [session]);

  useEffect(() => {
    if (!state) return;
    if (!state.invited) router.replace(state.is_admin ? "/host" : "/");
  }, [state, router]);

  // Show the draw animation once per assignment.
  const drawKey = state?.santa ? `${state.me?.number}-${state.santa.recipient_number}` : null;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depends on localStorage
    if (drawKey && localStorage.getItem("fyg-draw-seen") !== drawKey) setShowReveal(true);
  }, [drawKey]);

  if (!session || !state) return error ? <div className="p-6"><Notice tone="error">{error}</Notice></div> : <Spinner />;
  if (!state.invited) return <Spinner />;

  const phase = state.event.phase;
  const dots: Record<Tab, boolean> = {
    home: false,
    gift: phase === "hunting" && !!state.hunter && !state.hunter.found_at,
    hide: !!state.santa && !state.santa.hidden_at && (phase === "hiding" || phase === "hunting"),
    tree: !!state.hunter?.found_at && !state.hunter.checked_in_at,
  };
  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <Snow />
      <header className="sticky top-0 z-20 flex h-15 items-center justify-between border-b border-cream/10 bg-pine/95 px-5 py-3 backdrop-blur">
        <span className="font-serif text-xl font-bold">FindYourGift</span>
        {state.me?.number != null && (
          <div className="flex gap-1.5">
            <span className="rounded-full bg-cream px-3 py-1.5 text-[13px] font-semibold text-pine">Me {num(state.me.number)}</span>
            {state.santa && (
              <span className="rounded-full bg-berry px-3 py-1.5 text-[13px] font-semibold text-white">Santa {num(state.santa.recipient_number)}</span>
            )}
          </div>
        )}
      </header>

      <main className="relative z-10 flex flex-1 flex-col gap-5 px-5 pb-28 pt-5">
        {error && <Notice tone="error">Connection trouble: {error}</Notice>}
        {tab === "home" && <HomeTab state={state} wall={wall} now={now} go={go} />}
        {tab === "gift" && <GiftTab state={state} now={now} go={go} refresh={refresh} initialCode={deep.t} />}
        {tab === "hide" && <HideTab state={state} now={now} refresh={refresh} />}
        {tab === "tree" && <TreeTab state={state} wall={wall} refresh={refresh} initialCode={deep.c} go={go} />}
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 mx-auto flex h-[76px] max-w-md border-t border-cream/10 bg-pine-dark px-1.5 pb-2">
        {([
          ["home", "Home", "home"],
          ["gift", "My Gift", "search"],
          ["hide", "My Hide", "gift"],
          ["tree", "Tree", "tree"],
        ] as const).map(([id, label, icon]) => (
          <button key={id} onClick={() => go(id)} aria-current={tab === id ? "page" : undefined}
            className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${tab === id ? "text-gold" : "text-cream/70"}`}>
            {dots[id] && <span className="absolute right-[calc(50%-18px)] top-2.5 h-2.5 w-2.5 rounded-full border-2 border-pine-dark bg-berry" aria-label="needs attention" />}
            <Icon name={icon} size={24} />
            {label}
          </button>
        ))}
      </nav>

      {showReveal && state.santa && state.me?.number != null && (
        <DrawReveal me={state.me.number} santaFor={state.santa.recipient_number}
          onDone={() => { localStorage.setItem("fyg-draw-seen", drawKey!); setShowReveal(false); go("hide"); }} />
      )}
    </div>
  );
}
