"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useAuth";
import { supabase } from "@/lib/supabase";
import { Spinner } from "@/components/ui";
import { TreeHunt } from "@/components/backdrop/Scenes";
import "./backdrop.css";

/**
 * Animated backdrop for the event screen / projector.
 * F or double-click toggles full screen; the mouse pointer hides when it rests.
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
  const [pointer, setPointer] = useState(true);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const wake = () => {
      setPointer(true);
      clearTimeout(idle.current);
      idle.current = setTimeout(() => setPointer(false), 2500);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "f" || e.key === "F") toggleFullscreen();
    };
    wake();
    addEventListener("pointermove", wake);
    addEventListener("keydown", onKey);
    addEventListener("dblclick", toggleFullscreen);
    return () => {
      clearTimeout(idle.current);
      removeEventListener("pointermove", wake);
      removeEventListener("keydown", onKey);
      removeEventListener("dblclick", toggleFullscreen);
    };
  }, []);

  return (
    <main className="fixed inset-0 overflow-hidden bg-pine-dark" style={{ cursor: pointer ? undefined : "none" }}>
      <TreeHunt />
      <div className="bd-title">
        {/* eslint-disable-next-line @next/next/no-img-element -- static logo, sized by CSS */}
        <img className="bd-logo" src="/backdrop/techcasys-logo-blue.png" alt="Techcasys" width={1205} height={271} />
        <p className="bd-eyebrow">Find Your Gift</p>
        <h1 className="bd-h1">Christmas 2026</h1>
        <p className="bd-sub">a Secret Santa treasure hunt</p>
      </div>
    </main>
  );
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}
