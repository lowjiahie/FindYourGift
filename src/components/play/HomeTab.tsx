"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight, Ban, BookOpen, CalendarClock, Camera, CheckCircle2, Clock, Gift, Hourglass, LogOut, MapPin, PartyPopper, QrCode, ScanLine, Sparkles,
  TreePine, Wallet, type LucideIcon,
} from "lucide-react";
import { clock, num, phaseLabel } from "@/lib/format";
import type { MyState, Tab, WallData } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui";
import { stepsDone } from "@/lib/steps";
import { playerChecklist } from "@/lib/checklist";
import { WishCard } from "./WishCard";
import { Progress } from "./Progress";
import { Checklist } from "./Checklist";

type Next = { icon: LucideIcon; anim: string; title: ReactNode; body: ReactNode; cta?: ReactNode; tab?: Tab };

/** What to do next, in one short card. */
function nextUp(state: MyState): Next {
  const { event, santa, hunter } = state;
  const phase = event.phase;
  const R = santa ? num(santa.recipient_number) : "";
  if (phase === "ended") return { icon: Sparkles, anim: "sparkle", title: "Merry Christmas!", body: "See everyone's photos at the tree.", cta: "Photo wall", tab: "tree" };
  if (phase === "setup") return { icon: Hourglass, anim: "spin-slow", title: "You're on the list", body: "Your numbers appear when the host runs the draw." };
  if (phase === "hiding" && !santa?.hidden_at) return { icon: Gift, anim: "bob", title: <>Santa job for <span className="secret">{R}</span></>, body: "Buy, label, hide the card, write clues.", cta: "Open my Santa job", tab: "hide" };
  if (phase === "hiding") return { icon: CheckCircle2, anim: "pop", title: "All set. Now we wait.", body: "Clues are sealed until the hunt starts.", cta: "Edit my clues", tab: "hide" };
  if (hunter && !hunter.found_at && phase === "hunting") return { icon: ScanLine, anim: "wiggle", title: "The hunt is on!", body: <>Find the public QR code marked <span className="secret">{num(state.me?.number)}</span> and scan it for your private code.</>, cta: "Read my riddle", tab: "gift" };
  if (hunter?.found_at && !hunter.checked_in_at) return { icon: TreePine, anim: "bob", title: "Claim your gift", body: `Find the gift with private code ${hunter.private_code ?? ""} at the tree.`, cta: "Go to the tree", tab: "tree" };
  if (hunter?.checked_in_at && santa && !santa.found_at) return { icon: QrCode, anim: "wiggle", title: <><span className="secret">{R}</span> still needs you</>, body: "They're still searching. Throw them a clue.", cta: <>Help <span className="secret">{R}</span></>, tab: "hide" };
  return { icon: PartyPopper, anim: "wiggle", title: "Merry Christmas!", body: "Thanks for playing. See everyone's photos.", cta: "Photo wall", tab: "tree" };
}

export function HomeTab({ state, wall, now, go, refresh }: {
  state: MyState; wall: WallData | null; now: number; go: (t: Tab, target?: string) => void; refresh: () => Promise<void>;
}) {
  const router = useRouter();
  const { event, santa, me } = state;
  const phase = event.phase;
  const R = santa ? num(santa.recipient_number) : "";
  const next = nextUp(state);
  const huntStart = event.hunt_started_at ? new Date(event.hunt_started_at).getTime() : null;
  const first = me?.name?.split(" ")[0];

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl font-bold leading-tight">Hi {first} <span className="wiggle inline-block" aria-hidden="true">👋</span></h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-cream/70"><Clock size={14} aria-hidden="true" /> {phaseLabel[phase]}</p>
        </div>
        <Link href="/guide" aria-label="How it works"
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-cream/30 px-3.5 text-sm font-semibold hover:bg-cream/10">
          <BookOpen size={16} aria-hidden="true" /> Guide
        </Link>
      </header>


      <Progress done={stepsDone(state)} />

      <section className="pop relative overflow-hidden rounded-2xl bg-cream p-5 text-ink shadow-xl" aria-label="Next up">
        <Sparkles size={18} className="sparkle absolute right-4 top-4 text-gold" aria-hidden="true" />
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-berry text-white shadow">
            <next.icon size={28} className={next.anim} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-wider text-berry">Next up</p>
            <h2 className="font-serif text-2xl font-bold leading-tight">{next.title}</h2>
          </div>
        </div>
        <p className="mt-3 text-[15px] leading-snug text-ink-soft">{next.body}</p>
        {next.cta && next.tab && (
          <Button className="mt-4" onClick={() => go(next.tab!)}>{next.cta} <ArrowRight size={18} aria-hidden="true" /></Button>
        )}
      </section>

      {phase !== "ended" && (
        <Link href="/demo" className="flex min-h-16 items-center gap-3 rounded-2xl border border-gold/50 px-4 py-3 hover:bg-cream/5">
          <CalendarClock size={26} className="shrink-0 text-gold" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Party day plan</span>
            <span className="block text-[13px] text-cream/75">See the timeline and a demo hunt</span>
          </span>
          <ArrowRight size={18} className="shrink-0 text-gold" aria-hidden="true" />
        </Link>
      )}

      {wall && phase !== "setup" && (
        <div className="grid grid-cols-2 gap-3">
          {phase === "hiding"
            ? <Stat icon={QrCode} label="Cards hidden" value={wall.hidden} total={wall.total} />
            : <Stat icon={Gift} label="Gifts claimed" value={wall.checked_in} total={wall.total} />}
          {huntStart && phase === "hunting"
            ? <Stat icon={Clock} label="Hunt time" text={clock((now - huntStart) / 1000)} live />
            : phase === "hunting" || phase === "ended"
              ? <Stat icon={ScanLine} label="Cards found" value={wall.found} total={wall.total} />
              : <Stat icon={Gift} label="Players" text={String(wall.total)} />}
        </div>
      )}

      {phase !== "ended" && <Checklist {...playerChecklist(state)} recipient={R} go={go} refresh={refresh} />}

      {santa && (phase === "hiding" || me?.wish) && <WishCard wish={me?.wish ?? null} open={phase === "hiding"} refresh={refresh} />}

      {phase !== "setup" && (
        <section className="flex flex-col gap-3 rounded-2xl border border-cream/15 p-4" aria-label="Event rules">
          <h2 className="text-lg font-bold">Event rules</h2>
          {event.area && <Rule icon={MapPin} title="Where to hide the public QR code">{event.area}</Rule>}
          <Rule icon={Camera} title="Photo of the hiding spot">
            Take a photo of where you hid the public QR code and upload it on the website{event.hide_by ? ` by ${event.hide_by}` : ""}.
          </Rule>
          <Rule icon={Ban} title="Hands off">Do not move other people&apos;s QR codes. Found one that isn&apos;t yours? Put it back.</Rule>
          {event.budget && <Rule icon={Wallet} title="Gift budget">{event.budget}</Rule>}
          <Rule icon={TreePine} title="Where the gifts go">Under the tree, private code on a sticky note.</Rule>
        </section>
      )}

      <button
        onClick={() => supabase().auth.signOut().then(() => router.replace("/login"))}
        className="mt-2 flex min-h-11 items-center gap-1.5 self-center text-sm text-cream/60 hover:text-cream"
      >
        <LogOut size={15} aria-hidden="true" /> Not {first}? Sign out
      </button>
    </>
  );
}


function Stat({ icon: Icon, label, value, total, text, live }: {
  icon: LucideIcon; label: string; value?: number; total?: number; text?: string; live?: boolean;
}) {
  const pct = total ? ((value ?? 0) / total) * 100 : 0;
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-pine-dark/70 p-3.5">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-cream/70">
        <Icon size={14} className="text-gold" aria-hidden="true" /> {label}
        {live && <span className="live-dot ml-auto h-2 w-2 rounded-full bg-berry" aria-hidden="true" />}
      </p>
      <p className="font-serif text-2xl font-bold tabular-nums leading-none">
        {text ?? <>{value}<span className="text-base text-cream/50"> / {total}</span></>}
      </p>
      {total != null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-cream/10"><div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${pct}%` }} /></div>
      )}
    </div>
  );
}

function Rule({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold"><Icon size={18} /></span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-gold">{title}</p>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{children}</p>
      </div>
    </div>
  );
}
