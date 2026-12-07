"use client";

import { BellRing } from "lucide-react";
import type { Step } from "@/lib/checklist";
import type { Phase, Tab } from "@/lib/types";
import { Button } from "@/components/ui";
import { StepList } from "./Checklist";

/** Pop-up of what is still left to do, shown when the app opens and when the event moves on. */
export function Reminder({ steps, phase, go, refresh, onClose }: {
  steps: Step[]; phase: Phase; go: (t: Tab, target?: string) => void; refresh: () => Promise<void>; onClose: () => void;
}) {
  const urgent = phase === "hunting" && steps.some((s) => s.key === "hidden" || s.key === "at_tree");
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-[#04100c]/75" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="remind-title" onClick={(e) => e.stopPropagation()}
        className="pop mx-auto flex max-h-[85dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-2xl bg-cream p-6 pb-8 text-ink">
        <div className="flex items-center gap-3">
          <span className="wiggle flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-berry text-white"><BellRing size={22} aria-hidden="true" /></span>
          <div>
            <h2 id="remind-title" className="font-serif text-2xl font-bold">Still to do</h2>
            <p className="text-sm text-ink-soft">
              {urgent ? "The hunt has started. Your hunter is waiting on these!" : `${steps.length} step${steps.length > 1 ? "s" : ""} left. Tick them off as you go.`}
            </p>
          </div>
        </div>
        <StepList steps={steps} tone="light" refresh={refresh} go={(t, target) => { onClose(); go(t, target); }} />
        <Button onClick={onClose}>Got it</Button>
      </div>
    </div>
  );
}
