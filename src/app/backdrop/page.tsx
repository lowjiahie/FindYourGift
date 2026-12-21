"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Maximize, Type } from "lucide-react";
import { useSession } from "@/lib/useAuth";
import { supabase } from "@/lib/supabase";
import { Spinner } from "@/components/ui";
import { AuroraForest, BokehLights, GiftTrail, GoldenTree, TreeHunt } from "@/components/backdrop/Scenes";
import "./backdrop.css";

const SCENES = [
  { name: "Hunt to the Tree", Scene: TreeHunt, place: "left", logo: true },
  { name: "Aurora Forest", Scene: AuroraForest, place: "center", logo: false },
  { name: "Fairy Lights", Scene: BokehLights, place: "center", logo: false },
  { name: "Gift Trail", Scene: GiftTrail, place: "top", logo: false },
  { name: "Golden Tree", Scene: GoldenTree, place: "bottom", logo: false },
] as const;

const subscribe = (cb: () => void) => {
  addEventListener("hashchange", cb);
  return () => removeEventListener("hashchange", cb);
};
const currentIndex = () => {
  const n = parseInt(location.hash.slice(1), 10);
  return n >= 1 && n <= SCENES.length ? n - 1 : 0;
};
const go = (i: number) => {
  location.hash = String(((i % SCENES.length) + SCENES.length) % SCENES.length + 1);
};

/**
 * Animated backdrops for the event screen / projector. /backdrop#1 … #5 picks one.
 * Keys: ← → switch, T title on/off, F full screen. Controls hide when the mouse rests.
 * Host only, like the big screen: open it from the host dashboard.
 */
export default function BackdropPage() {
  const router = useRouter();
  const session = useSession();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    supabase()
      .rpc("is_admin")
      .then(({ data, error }) => setAllowed(!error && data === true));
  }, [session, router]);

  if (allowed === false) return <p className="p-10 text-xl">Open the backdrop from the host account.</p>;
  if (!allowed) return <Spinner label="Setting up the backdrop…" />;
  return <Backdrop />;
}

function Backdrop() {
  const index = useSyncExternalStore(subscribe, currentIndex, () => 0);
  const [title, setTitle] = useState(true);
  const [ui, setUi] = useState(true);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const wake = () => {
      setUi(true);
      clearTimeout(idle.current);
      idle.current = setTimeout(() => setUi(false), 2500);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(currentIndex() + 1);
      else if (e.key === "ArrowLeft") go(currentIndex() - 1);
      else if (e.key === "t" || e.key === "T") setTitle((v) => !v);
      else if (e.key === "f" || e.key === "F") toggleFullscreen();
    };
    wake();
    addEventListener("pointermove", wake);
    addEventListener("pointerdown", wake);
    addEventListener("keydown", onKey);
    return () => {
      clearTimeout(idle.current);
      removeEventListener("pointermove", wake);
      removeEventListener("pointerdown", wake);
      removeEventListener("keydown", onKey);
    };
  }, []);

  const { Scene, place, logo } = SCENES[index];

  return (
    <main className="fixed inset-0 overflow-hidden bg-pine-dark" style={{ cursor: ui ? undefined : "none" }}>
      <Scene key={index} />
      {title && (
        <div key={`t${index}`} className="bd-title" data-place={place}>
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element -- static logo, sized by CSS
            <img className="bd-logo" src="/backdrop/techcasys-logo-blue.png" alt="Techcasys" width={1205} height={271} />
          )}
          <p className="bd-eyebrow">{logo ? "Find Your Gift" : "Techcasys · Christmas 2026"}</p>
          <h1 className="bd-h1">{logo ? "Christmas 2026" : "Find Your Gift"}</h1>
          <p className="bd-sub">a Secret Santa treasure hunt</p>
        </div>
      )}
      <nav
        className="bd-controls fixed bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/45 p-1.5 text-sm text-cream backdrop-blur-md"
        data-hidden={!ui}
        aria-label="Backdrop controls"
      >
        <button className="rounded-full p-2 hover:bg-white/10" onClick={() => go(index - 1)} aria-label="Previous backdrop">
          <ChevronLeft size={18} />
        </button>
        {SCENES.map((s, i) => (
          <button
            key={s.name}
            onClick={() => go(i)}
            aria-current={i === index}
            aria-label={s.name}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 ${i === index ? "bg-gold font-semibold text-ink" : "hover:bg-white/10"}`}
          >
            {i + 1}
            <span className="hidden md:inline">. {s.name}</span>
          </button>
        ))}
        <button className="rounded-full p-2 hover:bg-white/10" onClick={() => go(index + 1)} aria-label="Next backdrop">
          <ChevronRight size={18} />
        </button>
        <span className="mx-1 h-5 w-px bg-white/20" />
        <button className={`rounded-full p-2 ${title ? "text-gold" : ""} hover:bg-white/10`} onClick={() => setTitle((v) => !v)} aria-pressed={title} aria-label="Show event title">
          <Type size={18} />
        </button>
        <button className="rounded-full p-2 hover:bg-white/10" onClick={toggleFullscreen} aria-label="Full screen">
          <Maximize size={18} />
        </button>
      </nav>
    </main>
  );
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}
