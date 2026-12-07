import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, BellRing, Camera, Dices, Gift, Heart, Lightbulb, Lock, MessageCircle, QrCode, ScanLine, ShoppingBag, TreePine, X,
} from "lucide-react";
import { Lights } from "@/components/Festive";
import { Snow } from "@/components/ui";
import { BackButton } from "@/components/BackButton";

export const metadata: Metadata = { title: "How it works", description: "The Secret Santa treasure hunt, step by step." };

/** Public, illustrated walkthrough of the whole event. No sign-in needed, so the host can share the link. */
export default function GuidePage() {
  return (
    <main className="relative mx-auto flex w-full max-w-md flex-col gap-8 px-5 pb-16 pt-4">
      <Snow />
      <div className="absolute inset-x-0 top-0"><Lights /></div>

      <div className="relative z-10 pt-7"><BackButton /></div>

      <header className="relative flex flex-col gap-3 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.15em] text-gold">Event guide</p>
        <h1 className="font-serif text-4xl font-bold leading-tight">How the gift hunt works</h1>
        <p className="text-cream/80">Everyone is a Secret Santa and a hunter at the same time. Names stay secret: you only ever see numbers.</p>
      </header>

      <Overview />

      <Chapter n={1} title="After the draw" when="Weeks before the party">
        <Step n={1} title="Get your two numbers" art={<NumbersArt />}>
          The app shows <b>who you are</b> (say <b>#02</b>) and <b>who you buy for</b> (say <b>#05</b>). You never learn #05&apos;s name, and #05 never learns yours.
        </Step>
        <Step n={2} title="Write your wish" art={<WishArt />}>
          Tell your own Santa what you&apos;d like. Only they see it. You can change it until the hunt starts.
        </Step>
        <Step n={3} title="Buy the gift and label it" art={<GiftArt />}>
          Buy a gift for #05 within the budget. Write your <b>private code</b> (in the app) on a sticky note and stick it on the gift.
        </Step>
        <Step n={4} title="Collect #05's QR card" art={<CardArt />}>
          The host prints every QR card. Pick up the one marked with <b>the number you buy for</b>.
        </Step>
      </Chapter>

      <Chapter n={2} title="On the day, before the hunt" when="Party day">
        <Step n={5} title="Put the gift under the tree" art={<TreeArt />}>
          Leave the gift, with its sticky note, under the Christmas tree. Gifts wait there until they&apos;re claimed.
        </Step>
        <Step n={6} title="Hide the QR card and write clues" art={<ClueArt />}>
          Hide #05&apos;s QR card inside the allowed area. In the app write a riddle note, 2 backup hints and take a photo of the spot, then tap <b>Submit</b>.
        </Step>
        <Step n={7} title="Tick your checklist" art={<ChecklistArt />}>
          The Home tab shows what&apos;s left and reminds you with a pop-up. The host can see who still has steps to do.
        </Step>
      </Chapter>

      <Chapter n={3} title="The hunt" when="When the host says go">
        <Step n={8} title="Read your riddle" art={<HintArt />}>
          Your Santa&apos;s riddle opens for everyone at the same moment. Hint 2 and hint 3 unlock on a timer. Stuck? Chat with your Santa or tap <b>Nudge</b>. They can also show you the photo of the spot.
        </Step>
        <Step n={9} title="Find your card and scan it" art={<ScanArt />}>
          Look for the QR card with <b>your</b> number. Scan it in the app (<b>Find Mine → Scan a card</b>). The right card gives you your <b>private code</b>. Found someone else&apos;s? Put it back exactly where it was.
        </Step>
        <Step n={10} title="Claim your gift at the tree" art={<ClaimArt />}>
          Find the gift with your private code on its sticky note. In the <b>Tree</b> tab, scan the big screen, snap a photo with your gift and check in.
        </Step>
        <Step n={11} title="Say thanks" art={<ThanksArt />}>
          Send your Santa an anonymous thank-you. Who sent your gift stays a Christmas secret.
        </Step>
      </Chapter>

      <section className="flex flex-col gap-3 rounded-2xl bg-cream/5 p-5">
        <h2 className="font-serif text-2xl font-bold">Good to know</h2>
        <Tip>Use the <b>scanner inside the app</b>, not your phone&apos;s camera app.</Tip>
        <Tip>Only hide cards in the allowed area. The host shows it on your Home tab.</Tip>
        <Tip>Never take a card or gift that isn&apos;t yours.</Tip>
        <Tip>Lost? The host can see every clue and help you, without telling you who your Santa is.</Tip>
      </section>

      <Link href="/play" className="flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-berry px-5 font-semibold text-white hover:bg-berry-dark">
        Open the game <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </main>
  );
}

function Overview() {
  const items = [
    { icon: Dices, label: "Draw" },
    { icon: ShoppingBag, label: "Buy" },
    { icon: QrCode, label: "Hide card" },
    { icon: ScanLine, label: "Hunt" },
    { icon: TreePine, label: "Claim" },
  ];
  return (
    <ol className="relative flex justify-between rounded-2xl bg-pine-dark/80 px-3 py-4" aria-label="The whole event in five steps">
      {items.map(({ icon: Icon, label }, i) => (
        <li key={label} className="flex flex-1 flex-col items-center gap-1.5 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold text-[#1b140a]"><Icon size={20} aria-hidden="true" /></span>
          <span className="text-[11px] font-semibold leading-tight">{i + 1}. {label}</span>
        </li>
      ))}
    </ol>
  );
}

function Chapter({ n, title, when, children }: { n: number; title: string; when: string; children: React.ReactNode }) {
  return (
    <section className="relative flex flex-col gap-4" aria-labelledby={`ch${n}`}>
      <div className="flex items-baseline gap-3 border-b border-cream/15 pb-2">
        <span className="font-serif text-3xl font-bold text-gold">{n}</span>
        <div>
          <h2 id={`ch${n}`} className="font-serif text-2xl font-bold leading-tight">{title}</h2>
          <p className="text-sm text-cream/65">{when}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Step({ n, title, art, children }: { n: number; title: string; art: React.ReactNode; children: React.ReactNode }) {
  return (
    <article className="overflow-hidden rounded-2xl bg-cream text-ink shadow-lg">
      <div aria-hidden="true" className="flex h-36 items-center justify-center gap-3 bg-[#f3e9d6] px-4">{art}</div>
      <div className="flex gap-3 p-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-berry text-sm font-bold text-white">{n}</span>
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-bold leading-snug">{title}</h3>
          <p className="text-[15px] leading-relaxed text-ink-soft [&_b]:text-ink">{children}</p>
        </div>
      </div>
    </article>
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2.5 text-[15px] leading-snug text-cream/85 [&_b]:text-cream">
      <Lightbulb size={18} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/* ---------- small illustrations, drawn with the app's own pieces ---------- */

const Num = ({ n, dark }: { n: string; dark?: boolean }) => (
  <span className={`flex h-20 w-16 items-center justify-center rounded-xl font-serif text-3xl font-bold shadow ${dark ? "bg-pine text-gold" : "bg-berry text-white"}`}>{n}</span>
);
const Caption = ({ children }: { children: React.ReactNode }) => <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">{children}</span>;

function NumbersArt() {
  return (
    <>
      <span className="flex flex-col items-center gap-1"><Num n="#02" dark /><Caption>You are</Caption></span>
      <ArrowRight className="text-ink-soft" />
      <span className="flex flex-col items-center gap-1"><Num n="#05" /><Caption>You buy for</Caption></span>
    </>
  );
}

function WishArt() {
  return (
    <span className="flex w-52 flex-col gap-1 rounded-xl bg-white p-3 text-left shadow">
      <span className="flex items-center gap-1.5 text-xs font-bold text-berry"><Heart size={14} /> My gift wish</span>
      <span className="text-sm">A cosy mug and dark chocolate</span>
      <span className="flex items-center gap-1 text-[11px] text-ink-soft"><Lock size={11} /> Only your Santa sees this</span>
    </span>
  );
}

function GiftArt() {
  return (
    <span className="relative">
      <Gift size={84} strokeWidth={1.4} className="text-berry" />
      <span className="sticky-note absolute -right-12 top-1 rotate-6 px-2 pb-1 pt-2.5 font-mono text-sm font-bold">KSFEC</span>
    </span>
  );
}

function CardArt() {
  return (
    <span className="flex w-28 rotate-[-4deg] flex-col items-center gap-1 rounded-lg border-2 border-dashed border-berry bg-white p-2 shadow">
      <span className="font-serif text-xl font-bold text-pine">#05</span>
      <QrCode size={46} strokeWidth={1.5} />
      <span className="font-mono text-[10px] font-bold">SNOW-630</span>
    </span>
  );
}

function TreeArt() {
  return (
    <span className="relative flex items-end">
      <TreePine size={96} strokeWidth={1.3} className="text-pine-light" />
      <Gift size={34} className="-ml-6 text-berry" />
      <Gift size={28} className="-ml-1 text-gold" />
    </span>
  );
}

function ClueArt() {
  return (
    <>
      <span className="sticky-note w-32 -rotate-3 px-3 pb-2 pt-4 font-hand text-lg leading-tight">Where the beans live, look up high…</span>
      <span className="flex flex-col gap-1.5">
        <span className="flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs shadow"><Lightbulb size={12} className="text-gold" /> Hint 2</span>
        <span className="flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs shadow"><Lightbulb size={12} className="text-gold" /> Hint 3</span>
        <span className="flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs shadow"><Camera size={12} className="text-berry" /> Photo</span>
      </span>
    </>
  );
}

function ChecklistArt() {
  const rows = [["Buy a gift", true], ["Code on the gift", true], ["Hide the card", false]] as const;
  return (
    <span className="relative flex w-52 flex-col gap-1.5 rounded-xl bg-white p-3 shadow">
      <BellRing size={22} className="absolute -right-3 -top-3 rounded-full bg-berry p-1 text-white" />
      {rows.map(([t, done]) => (
        <span key={t} className="flex items-center gap-2 text-sm">
          <span className={`h-4 w-4 rounded border-2 ${done ? "border-gold bg-gold" : "border-ink/40"}`} />
          <span className={done ? "text-ink/45 line-through" : ""}>{t}</span>
        </span>
      ))}
    </span>
  );
}

function HintArt() {
  return (
    <>
      <span className="sticky-note w-28 rotate-2 px-3 pb-2 pt-4 font-hand text-base leading-tight">Where the beans live…</span>
      <span className="flex w-28 flex-col gap-1.5">
        <span className="flex items-center gap-1 self-start rounded-2xl rounded-bl-sm bg-white px-2.5 py-1 text-xs shadow"><MessageCircle size={12} /> Upstairs?</span>
        <span className="self-end rounded-2xl rounded-br-sm bg-berry px-2.5 py-1 text-xs text-white shadow">Warmer!</span>
      </span>
    </>
  );
}

function Phone({ children }: { children: React.ReactNode }) {
  return <span className="flex h-28 w-20 flex-col items-center justify-center gap-1 rounded-2xl border-4 border-ink bg-pine p-1.5 text-cream shadow">{children}</span>;
}

function ScanArt() {
  return (
    <>
      <span className="flex w-20 flex-col items-center gap-0.5 rounded-lg border-2 border-dashed border-berry bg-white p-1.5 shadow">
        <span className="font-serif text-base font-bold text-pine">#02</span>
        <QrCode size={34} strokeWidth={1.5} />
      </span>
      <ArrowRight className="text-ink-soft" />
      <Phone>
        <span className="text-[8px] font-bold uppercase tracking-wider text-gold">Private code</span>
        <span className="rounded bg-cream px-1 font-mono text-[11px] font-bold text-ink">KSFEC</span>
      </Phone>
    </>
  );
}

function ClaimArt() {
  return (
    <>
      <span className="relative mr-4">
        <Gift size={64} strokeWidth={1.4} className="text-berry" />
        <span className="sticky-note absolute -bottom-3 -right-4 -rotate-6 px-1.5 pb-0.5 pt-2 font-mono text-xs font-bold">KSFEC</span>
      </span>
      <Phone>
        <ScanLine size={26} className="text-gold" />
        <span className="text-[9px] font-semibold">Scan the big screen</span>
        <Camera size={16} />
      </Phone>
    </>
  );
}

function ThanksArt() {
  return (
    <span className="flex flex-col items-center gap-2">
      <span className="rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm shadow">Thank you, Santa! 🎄</span>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft"><X size={12} /> No names, ever</span>
    </span>
  );
}
