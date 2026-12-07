"use client";

import { clock, num, phaseLabel } from "@/lib/format";
import type { MyState, WallData } from "@/lib/types";
import type { Tab } from "@/lib/types";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui";
import { BookOpen, MapPin, TreePine, Wallet } from "lucide-react";
import { WishCard } from "./WishCard";
import { Progress } from "./Progress";
import { stepsDone } from "@/lib/steps";
import { playerChecklist } from "@/lib/checklist";
import { Checklist } from "./Checklist";

export function HomeTab({ state, wall, now, go, refresh }: {
  state: MyState; wall: WallData | null; now: number; go: (t: Tab, target?: string) => void; refresh: () => Promise<void>;
}) {
  const router = useRouter();
  const { event, santa, hunter, me } = state;
  const phase = event.phase;
  const R = santa ? num(santa.recipient_number) : "";

  let next: { title: string; body: string; cta?: string; tab?: Tab };
  if (phase === "ended") next = { title: "Merry Christmas!", body: "The event has ended. Check the tree for everyone's photos.", cta: "See the photo wall", tab: "tree" };
  else if (phase === "setup") next = { title: "You're on the list", body: "When the host runs the draw, you'll get your number and the number you're Santa for." };
  else if (phase === "hiding" && !santa?.hidden_at) next = { title: `Your Santa job for ${R}`, body: `Buy the gift and stick your private code on it with a sticky note. Hide ${R}'s QR card, then write the sticky note, two hints and a photo of the spot.`, cta: "Open my Santa job", tab: "hide" };
  else if (phase === "hiding") next = { title: "All set. Now we wait.", body: "Your clues are sealed until the host starts the hunt. Make sure the gift is under the tree.", cta: "Edit my clues", tab: "hide" };
  else if (hunter && !hunter.found_at && phase === "hunting") next = { title: `Find your QR card ${num(me?.number)}`, body: "Your sticky note is open. Find the card, scan it, and it gives you the code for your gift.", cta: "Open my sticky note", tab: "gift" };
  else if (hunter?.found_at && !hunter.checked_in_at) next = { title: "Claim your gift at the tree", body: `Find the gift with your private code ${hunter.private_code ?? ""}, scan the big screen and snap a photo.`, cta: "Go to the tree", tab: "tree" };
  else if (hunter?.checked_in_at && santa && !santa.found_at) next = { title: "You're checked in!", body: `Hunter ${R} is still looking for the gift you hid. Throw them a clue.`, cta: `Help ${R}`, tab: "hide" };
  else next = { title: "Merry Christmas!", body: "Thanks for playing. Check the tree for everyone's photos.", cta: "See the photo wall", tab: "tree" };

  const huntStart = event.hunt_started_at ? new Date(event.hunt_started_at).getTime() : null;

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold">Hi {me?.name?.split(" ")[0]}</h1>
          <p className="text-sm text-cream/70">{phaseLabel[phase]}</p>
        </div>
        <Link href="/guide" className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-cream/30 px-3 text-sm font-semibold hover:bg-cream/10">
          <BookOpen size={16} aria-hidden="true" /> How it works
        </Link>
      </div>

      <Progress done={stepsDone(state)} />

      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-3xl font-bold leading-tight">{next.title}</h2>
        <p className="leading-relaxed text-cream/80">{next.body}</p>
        {next.cta && next.tab && <Button className="mt-2" onClick={() => go(next.tab!)}>{next.cta}</Button>}
      </section>

      {phase !== "ended" && <Checklist {...playerChecklist(state)} recipient={R} go={go} refresh={refresh} />}

      {santa && (phase === "hiding" || me?.wish) && <WishCard wish={me?.wish ?? null} open={phase === "hiding"} refresh={refresh} />}

      {(event.area || event.budget) && (
        <section className="flex flex-col gap-3 rounded-2xl border border-cream/15 p-4" aria-label="Event rules">
          <h2 className="text-lg font-bold">Event rules</h2>
          {event.area && (
            <Rule icon={<MapPin size={20} />} title="Where to hide the QR cards">{event.area}</Rule>
          )}
          {event.budget && (
            <Rule icon={<Wallet size={20} />} title="Gift budget">{event.budget}</Rule>
          )}
          <Rule icon={<TreePine size={20} />} title="Where the gifts go">Under the Christmas tree, with the private code on a sticky note.</Rule>
        </section>
      )}

      {wall && phase !== "setup" && (
        <dl className="divide-y divide-cream/10 border-y border-cream/15 text-sm">
          {phase === "hiding"
            ? <Row label="QR cards hidden so far" value={`${wall.hidden} of ${wall.total}`} />
            : <Row label="Gifts claimed so far" value={`${wall.checked_in} of ${wall.total}`} />}
          {huntStart && phase === "hunting" && <Row label="Since the hunt began" value={clock((now - huntStart) / 1000)} />}
        </dl>
      )}

      <button
        onClick={() => supabase().auth.signOut().then(() => router.replace("/login"))}
        className="mt-4 min-h-11 self-center text-sm text-cream/70 underline hover:text-cream"
      >
        Not {me?.name?.split(" ")[0]}? Sign out
      </button>
    </>
  );
}

function Rule({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">{icon}</span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-gold">{title}</p>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{children}</p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-cream/65">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
