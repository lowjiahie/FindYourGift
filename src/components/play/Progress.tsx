import { Check, Dices, Gift, Search, TreePine } from "lucide-react";
import { stepNames } from "@/lib/steps";

const icons = [Dices, Gift, Search, TreePine];

/** Four named stages: ticked when done, red for the one to do now. */
export function Progress({ done }: { done: boolean[] }) {
  const current = done.indexOf(false);
  return (
    <ol className="flex" aria-label="Your progress">
      {stepNames.map((name, i) => {
        const Icon = done[i] ? Check : icons[i];
        const active = i === current;
        return (
          <li key={name} aria-current={active ? "step" : undefined} className="relative flex flex-1 flex-col items-center gap-1.5">
            {i > 0 && <span aria-hidden="true" className={`absolute right-[calc(50%+22px)] top-[17px] h-0.5 w-[calc(100%-44px)] ${done[i - 1] ? "bg-gold" : "bg-cream/20"}`} />}
            <span className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${done[i] ? "border-gold bg-gold text-[#1b140a]" : active ? "glow border-berry bg-berry text-white" : "border-cream/25 text-cream/50"}`}>
              <Icon size={18} aria-hidden="true" />
            </span>
            <span className={`text-xs ${active ? "font-bold text-cream" : "text-cream/65"}`}>{i + 1}. {name}</span>
            <span className="sr-only">{done[i] ? "done" : active ? "current step" : "not started"}</span>
          </li>
        );
      })}
    </ol>
  );
}
