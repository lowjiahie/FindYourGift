"use client";

import { clock, num, phaseLabel } from "@/lib/format";
import type { MyState, WallData } from "@/lib/types";
import type { Tab } from "@/lib/types";
import { Button, Card, Eyebrow, Icon } from "@/components/ui";

export function HomeTab({ state, wall, now, go }: { state: MyState; wall: WallData | null; now: number; go: (t: Tab) => void }) {
  const { event, santa, hunter, me } = state;
  const phase = event.phase;
  const R = santa ? num(santa.recipient_number) : "";

  let cur = 0;
  if (phase !== "setup") cur = 1;
  if (santa?.hidden_at && phase !== "hiding") cur = 2;
  if (phase === "hunting" || phase === "ended") cur = Math.max(cur, 2);
  if (hunter?.found_at) cur = 3;
  if (hunter?.checked_in_at) cur = 4;
  const steps = ["Draw", "Hide", "Find", "Claim"];

  let next: { title: string; body: string; cta?: string; tab?: Tab };
  if (phase === "setup") next = { title: "You're on the list", body: "When the host runs the draw, you'll get your number and the number you're Santa for." };
  else if (phase === "hiding" && !santa?.hidden_at) next = { title: `Hide the gift for ${R}`, body: `Tag it, tuck it somewhere sneaky and write the sticky note ${R} will see first.`, cta: "Write my sticky note", tab: "hide" };
  else if (phase === "hiding") next = { title: "All set. Now we wait.", body: "Your note is sealed until the host starts the hunt. Keep your phone close.", cta: "Edit my sticky note", tab: "hide" };
  else if (hunter && !hunter.found_at && phase === "hunting") next = { title: `Find gift ${num(me?.number)}`, body: "Your sticky note is open. Stuck? Nudge your Santa or wait for the next hint.", cta: "Open my sticky note", tab: "gift" };
  else if (hunter?.found_at && !hunter.checked_in_at) next = { title: "Bring it to the tree", body: "Scan the code on the big screen, snap a photo with your gift and check in.", cta: "Go to the tree", tab: "tree" };
  else if (hunter?.checked_in_at && santa && !santa.found_at) next = { title: "You're checked in!", body: `Hunter ${R} is still looking for the gift you hid. Throw them a clue.`, cta: `Help ${R}`, tab: "hide" };
  else next = { title: "Merry Christmas!", body: "Thanks for playing. Check the tree for everyone's photos.", cta: "See the photo wall", tab: "tree" };

  const huntStart = event.hunt_started_at ? new Date(event.hunt_started_at).getTime() : null;

  return (
    <>
      <div>
        <Eyebrow>{phaseLabel[phase]}</Eyebrow>
        <h1 className="mt-1 font-serif text-3xl font-bold">Hi {me?.name?.split(" ")[0]}</h1>
      </div>

      <ol className="flex gap-1 rounded-2xl bg-cream/5 px-1.5 py-3.5" aria-label="Your progress">
        {steps.map((label, i) => {
          const done = i < cur;
          const active = i === cur;
          return (
            <li key={label} className={`flex flex-1 flex-col items-center gap-1.5 text-[11px] font-semibold ${active ? "text-cream" : "text-cream/70"}`}>
              <span className={`flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] text-[13px] ${done ? "border-gold bg-gold text-[#1b140a]" : active ? "border-berry bg-berry text-white" : "border-cream/40"}`}>
                {done ? <Icon name="check" size={16} stroke={3} /> : i + 1}
              </span>
              {label}
            </li>
          );
        })}
      </ol>

      <Card className="flex flex-col gap-3">
        <Eyebrow className="text-berry-dark">Up next</Eyebrow>
        <h2 className="font-serif text-2xl font-bold leading-tight">{next.title}</h2>
        <p className="text-[15px] leading-relaxed text-ink-soft">{next.body}</p>
        {next.cta && next.tab && <Button onClick={() => go(next.tab!)}>{next.cta}</Button>}
      </Card>

      {wall && phase !== "setup" && (
        <div className="grid grid-cols-2 gap-2.5">
          {phase === "hiding" ? (
            <Stat big={`${wall.hidden}/${wall.total}`} small="gifts hidden" />
          ) : (
            <Stat big={`${wall.checked_in}/${wall.total}`} small="gifts claimed" />
          )}
          {huntStart ? <Stat big={clock((now - huntStart) / 1000)} small="since the hunt began" /> : <Stat big={String(wall.total)} small="players" />}
        </div>
      )}

      {(event.area || event.budget) && (
        <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-gold/60 p-4 text-sm">
          {event.area && <p><strong className="text-gold">Where gifts can be hidden:</strong> {event.area}</p>}
          {event.budget && <p><strong className="text-gold">Gift budget:</strong> {event.budget}</p>}
        </div>
      )}
    </>
  );
}

function Stat({ big, small }: { big: string; small: string }) {
  return (
    <div className="rounded-2xl bg-cream/5 p-3.5">
      <p className="font-serif text-2xl font-bold tabular-nums text-gold">{big}</p>
      <p className="text-xs text-cream/75">{small}</p>
    </div>
  );
}
