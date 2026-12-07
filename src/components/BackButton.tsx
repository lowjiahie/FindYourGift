"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/** Goes back to wherever the visitor came from in this app; otherwise to the game (which sends signed-out people to login). */
export function BackButton({ fallback = "/play", label = "Back" }: { fallback?: string; label?: string }) {
  const router = useRouter();
  function back() {
    // In-app link (the first page loaded was a different one), or a full page load from this site.
    const first = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const viaApp = !!first && new URL(first.name).pathname !== window.location.pathname;
    const fromSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin;
    if ((viaApp || fromSite) && window.history.length > 1) router.back();
    else router.push(fallback);
  }
  return (
    <button type="button" onClick={back}
      className="flex min-h-11 items-center gap-1.5 self-start rounded-xl border-[1.5px] border-cream/35 bg-cream/5 px-4 text-sm font-semibold hover:bg-cream/15">
      <ArrowLeft size={18} aria-hidden="true" /> {label}
    </button>
  );
}
