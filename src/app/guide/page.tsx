import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, BellRing, Camera, Clock, Dices, EyeOff, Gift, Heart, Lightbulb, Lock, MapPin, MessageCircle, PartyPopper,
  QrCode, ScanLine, ShoppingBag, Sparkles, StickyNote, TreePine, Undo2, Wallet, type LucideIcon,
} from "lucide-react";
import { Lights } from "@/components/Festive";
import { Snow } from "@/components/ui";
import { BackButton } from "@/components/BackButton";
import { ChapterNav, Reveal, RollingNumber } from "@/components/guide/Motion";

export const metadata: Metadata = { title: "How it works", description: "The Secret Santa treasure hunt, step by step." };

const chapters = [
  { id: "before", label: "Before", icon: "bag" as const },
  { id: "day", label: "Day before", icon: "tree" as const },
  { id: "hunt", label: "Hunt", icon: "scan" as const },
];

/** Public, illustrated walkthrough of the whole event. No sign-in needed, so the host can share the link. */
export default function GuidePage() {
  return (
    <main className="relative mx-auto flex w-full max-w-md flex-col gap-7 px-5 pb-16">
      <Snow />
      <div className="relative z-10 -mx-5"><Lights /></div>
      <div className="relative z-10"><BackButton /></div>

      <header className="relative flex flex-col items-center gap-3 text-center">
        <span className="bob flex h-16 w-16 items-center justify-center rounded-2xl bg-berry text-white shadow-lg"><Gift size={34} aria-hidden="true" /></span>
        <h1 className="font-serif text-4xl font-bold leading-tight">How the gift hunt works</h1>
        <p className="flex flex-wrap justify-center gap-2 text-sm">
          <Pill icon={Gift}>You give one gift</Pill>
          <Pill icon={ScanLine}>You hunt for one</Pill>
          <Pill icon={EyeOff}>Names stay secret</Pill>
        </p>
      </header>

      <Overview />

      <ChapterNav chapters={chapters} />

      <Chapter id="before" n={1} title="After the draw" when="Weeks before the party">
        <Step n={1} title="Get your two numbers" line="Only numbers. Never names." art={<NumbersArt />}
          chips={[[Dices, "You are #02"], [Gift, "You buy for #05"]]} />
        <Step n={2} title="Write your wish" line="Your Santa reads it next to your number. Everyone else sees it on the wish tree, with no name or number." art={<WishArt />}
          chips={[[Heart, "Ideas, not your name"], [Clock, "Editable until the hunt"]]} />
        <Step n={3} title="Collect your public QR code and a sticker" line="Pick up the public QR code marked with the number you buy for, plus a sticker to write your private code on." art={<CardArt />}
          chips={[[QrCode, "Printed by the host"], [StickyNote, "Sticker for the private code"]]} />
        <Step n={4} title="Buy the gift and label it" line="Write your private code on the sticker and stick it on the gift." art={<GiftArt />}
          chips={[[Wallet, "Stay in budget"], [StickyNote, "Code on the gift"]]} />
      </Chapter>

      <Chapter id="day" n={2} title="The day before" when="Hide the card, drop off the gift">
        <Step n={5} title="Place your gift under the tree (5th floor)" line="It waits there until its owner claims it." art={<TreeArt />}
          chips={[[TreePine, "Sticker facing out"]]} />
        <Step n={6} title="Hide the public QR code" line="Then write a riddle + 2 hints and upload a photo of the spot. Submit." art={<ClueArt />}
          chips={[[MapPin, "Allowed area only"], [Camera, "Photo is the last hint"], [Undo2, "Don't move others' QR codes"]]} />
        <Step n={7} title="Tick your checklist" line="The app reminds you what's left." art={<ChecklistArt />}
          chips={[[BellRing, "Pop-up reminders"]]} />
      </Chapter>

      <Chapter id="hunt" n={3} title="Party day: the hunt" when="When the host says go">
        <Step n={8} title="Read your riddle" line="Everyone's opens at the same moment." art={<HintArt />}
          chips={[[Lightbulb, "Hints unlock on a timer"], [MessageCircle, "Chat with your Santa"]]} />
        <Step n={9} title="Find the public QR code" line="Scan it in the app and get your private code." art={<ScanArt />}
          chips={[[ScanLine, "Find Mine → Scan"], [Undo2, "Not yours? Put it back"]]} />
        <Step n={10} title="Claim your gift" line="Find the gift with that private code at the tree. Type the private code in + snap a photo." art={<ClaimArt />}
          chips={[[TreePine, "Tree tab"], [Camera, "Goes on the check-in wall"]]} />
        <Step n={11} title="Say thanks" line="Your Santa stays a secret. Forever." art={<ThanksArt />}
          chips={[[Heart, "Anonymous thank-you"]]} />
        <Step n={12} title="Unbox it and share" line="Open your gift and snap a few photos in the Tree tab. They show up on the gift photo wall." art={<UnboxArt />}
          chips={[[Camera, "Up to 10 photos"], [PartyPopper, "Merry Christmas!"]]} />
      </Chapter>

      <Reveal>
        <section className="flex flex-col gap-3 rounded-2xl bg-cream/5 p-5">
          <h2 className="flex items-center gap-2 font-serif text-2xl font-bold"><Sparkles size={22} className="sparkle text-gold" aria-hidden="true" /> Golden rules</h2>
          <Rule icon={ScanLine}>Scan inside the app, not with the camera app.</Rule>
          <Rule icon={MapPin}>Hide cards only in the allowed area.</Rule>
          <Rule icon={Lock}>Never take a card or gift that isn&apos;t yours.</Rule>
          <Rule icon={MessageCircle}>Stuck? The host can help without spoiling anything.</Rule>
        </section>
      </Reveal>

      <Link href="/play" className="glow flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-berry px-5 font-semibold text-white hover:bg-berry-dark">
        Open the game <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </main>
  );
}

function Pill({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1.5 font-semibold">
      <Icon size={15} className="text-gold" aria-hidden="true" /> {children}
    </span>
  );
}

function Overview() {
  const items = [
    { icon: Dices, label: "Draw" },
    { icon: ShoppingBag, label: "Buy" },
    { icon: QrCode, label: "Hide" },
    { icon: ScanLine, label: "Hunt" },
    { icon: TreePine, label: "Claim" },
  ];
  return (
    <ol className="relative flex justify-between rounded-2xl bg-pine-dark/80 px-2 py-4" aria-label="The whole event in five steps">
      <span aria-hidden="true" className="absolute left-[10%] right-[10%] top-[38px] h-0.5 bg-gold/30" />
      {items.map(({ icon: Icon, label }, i) => (
        <li key={label} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
          <span className="bob flex h-11 w-11 items-center justify-center rounded-full bg-gold text-[#1b140a] shadow" style={{ animationDelay: `${i * 0.25}s` }}>
            <Icon size={20} aria-hidden="true" />
          </span>
          <span className="text-[12px] font-semibold">{label}</span>
        </li>
      ))}
    </ol>
  );
}

function Chapter({ id, n, title, when, children }: { id: string; n: number; title: string; when: string; children: React.ReactNode }) {
  return (
    <section id={id} className="relative flex scroll-mt-20 flex-col gap-4" aria-labelledby={`${id}-title`}>
      <Reveal>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-gold font-serif text-xl font-bold text-gold">{n}</span>
          <div>
            <h2 id={`${id}-title`} className="font-serif text-2xl font-bold leading-tight">{title}</h2>
            <p className="text-sm text-cream/65">{when}</p>
          </div>
        </div>
      </Reveal>
      {children}
    </section>
  );
}

function Step({ n, title, line, art, chips }: {
  n: number; title: string; line: string; art: React.ReactNode; chips: [LucideIcon, string][];
}) {
  return (
    <Reveal>
      <article className="overflow-hidden rounded-2xl bg-cream text-ink shadow-lg">
        <div aria-hidden="true" className="relative flex h-40 items-center justify-center gap-4 overflow-hidden bg-[#f3e9d6] px-4">
          <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-berry text-sm font-bold text-white shadow">{n}</span>
          {art}
        </div>
        <div className="flex flex-col gap-2.5 p-4">
          <h3 className="text-lg font-bold leading-snug">{title}</h3>
          <p className="-mt-1 text-[15px] leading-snug text-ink-soft">{line}</p>
          <ul className="flex flex-wrap gap-1.5">
            {chips.map(([Icon, text]) => (
              <li key={text} className="inline-flex items-center gap-1.5 rounded-full bg-pine/10 px-2.5 py-1 text-[13px] font-semibold text-pine">
                <Icon size={14} aria-hidden="true" /> {text}
              </li>
            ))}
          </ul>
        </div>
      </article>
    </Reveal>
  );
}

function Rule({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-[15px] leading-snug text-cream/90">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold"><Icon size={18} aria-hidden="true" /></span>
      <span>{children}</span>
    </p>
  );
}

/* ---------- animated illustrations, drawn with the app's own pieces ---------- */

const Caption = ({ children }: { children: React.ReactNode }) => <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">{children}</span>;

function NumbersArt() {
  return (
    <>
      <span className="flex flex-col items-center gap-1">
        <span className="flex h-20 w-[72px] items-center justify-center rounded-xl bg-pine font-serif text-3xl font-bold text-gold shadow"><RollingNumber value={2} /></span>
        <Caption>You are</Caption>
      </span>
      <ArrowRight className="bob text-ink-soft" />
      <span className="flex flex-col items-center gap-1">
        <span className="flex h-20 w-[72px] items-center justify-center rounded-xl bg-berry font-serif text-3xl font-bold text-white shadow"><RollingNumber value={5} /></span>
        <Caption>You buy for</Caption>
      </span>
    </>
  );
}

function WishArt() {
  return (
    <span className="relative flex w-52 flex-col gap-1 rounded-xl bg-white p-3 text-left shadow">
      <Heart size={26} className="bob absolute -right-3 -top-3 fill-berry text-berry" />
      <span className="flex items-center gap-1.5 text-xs font-bold text-berry">My gift wish</span>
      <span className="appear text-sm">A cosy mug and dark chocolate</span>
      <span className="flex items-center gap-1 text-[11px] text-ink-soft"><TreePine size={11} /> On the wish tree, no name</span>
    </span>
  );
}

function GiftArt() {
  return (
    <span className="relative">
      <Gift size={84} strokeWidth={1.4} className="bob text-berry" />
      <span className="sticky-note sway absolute -right-14 top-0 px-2 pb-1 pt-2.5 font-mono text-sm font-bold">KSFEC</span>
    </span>
  );
}

function CardArt() {
  return (
    <span className="sway flex w-28 flex-col items-center gap-1 rounded-lg border-2 border-dashed border-berry bg-white p-2 shadow-lg">
      <span className="font-serif text-xl font-bold text-pine">#05</span>
      <QrCode size={46} strokeWidth={1.5} />
      <span className="font-mono text-[10px] font-bold">SNOW-630</span>
    </span>
  );
}

function TreeArt() {
  return (
    <span className="relative flex items-end">
      <Sparkles size={18} className="sparkle absolute left-6 top-2 text-gold" />
      <Sparkles size={14} className="sparkle absolute right-10 top-10 text-gold" style={{ animationDelay: "0.6s" }} />
      <TreePine size={104} strokeWidth={1.3} className="text-pine-light" />
      <Gift size={34} className="drop-in -ml-6 text-berry" />
      <Gift size={28} className="drop-in -ml-1 text-gold" style={{ animationDelay: "0.4s" }} />
    </span>
  );
}

function ClueArt() {
  const hints: [LucideIcon, string, string][] = [[Lightbulb, "Hint 2", "text-gold"], [Lightbulb, "Hint 3", "text-gold"], [Camera, "Photo", "text-berry"]];
  return (
    <>
      <span className="sticky-note sway w-32 px-3 pb-2 pt-4 font-hand text-lg leading-tight">Where the beans live, look up high…</span>
      <span className="flex flex-col gap-1.5">
        {hints.map(([Icon, label, color], i) => (
          <span key={label} className="appear flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs shadow" style={{ animationDelay: `${i * 0.35}s` }}>
            <Icon size={12} className={color} /> {label}
          </span>
        ))}
      </span>
    </>
  );
}

function ChecklistArt() {
  const rows = ["Buy a gift", "Code on the gift", "Hide the card"];
  return (
    <span className="relative flex w-52 flex-col gap-1.5 rounded-xl bg-white p-3 shadow">
      <BellRing size={24} className="wiggle absolute -right-3 -top-3 rounded-full bg-berry p-1 text-white" />
      {rows.map((t, i) => (
        <span key={t} className="flex items-center gap-2 text-sm">
          <span className="tick h-4 w-4 rounded border-2 border-ink/40" style={{ animationDelay: `${i * 0.6}s` }} />
          <span>{t}</span>
        </span>
      ))}
    </span>
  );
}

function HintArt() {
  return (
    <>
      <span className="sticky-note sway w-28 px-3 pb-2 pt-4 font-hand text-base leading-tight">Where the beans live…</span>
      <span className="flex w-28 flex-col gap-1.5">
        <span className="appear flex items-center gap-1 self-start rounded-2xl rounded-bl-sm bg-white px-2.5 py-1 text-xs shadow"><MessageCircle size={12} /> Upstairs?</span>
        <span className="appear self-end rounded-2xl rounded-br-sm bg-berry px-2.5 py-1 text-xs text-white shadow" style={{ animationDelay: "0.7s" }}>Warmer!</span>
        <span className="appear flex items-center gap-1 self-start rounded-2xl rounded-bl-sm bg-gold px-2.5 py-1 text-xs shadow" style={{ animationDelay: "1.4s" }}><Lightbulb size={12} /> Hint 2</span>
      </span>
    </>
  );
}

function Phone({ children }: { children: React.ReactNode }) {
  return <span className="relative flex h-28 w-20 flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border-4 border-ink bg-pine p-1.5 text-cream shadow">{children}</span>;
}

function ScanArt() {
  return (
    <>
      <span className="relative flex w-20 flex-col items-center gap-0.5 overflow-hidden rounded-lg border-2 border-dashed border-berry bg-white p-1.5 shadow">
        <span className="font-serif text-base font-bold text-pine">#02</span>
        <QrCode size={34} strokeWidth={1.5} />
        <span className="scanline" />
      </span>
      <ArrowRight className="bob text-ink-soft" />
      <Phone>
        <span className="text-[8px] font-bold uppercase tracking-wider text-gold">Private code</span>
        <span className="appear rounded bg-cream px-1 font-mono text-[11px] font-bold text-ink">KSFEC</span>
      </Phone>
    </>
  );
}

function ClaimArt() {
  return (
    <>
      <span className="relative mr-4">
        <Gift size={64} strokeWidth={1.4} className="bob text-berry" />
        <span className="sticky-note absolute -bottom-3 -right-4 -rotate-6 px-1.5 pb-0.5 pt-2 font-mono text-xs font-bold">KSFEC</span>
      </span>
      <Phone>
        <span className="text-[8px] font-bold uppercase tracking-wider text-gold">Type code</span>
        <span className="sparkle rounded bg-cream px-1 font-mono text-[11px] font-bold text-ink">KSFEC</span>
        <Camera size={16} />
      </Phone>
    </>
  );
}

function UnboxArt() {
  return (
    <>
      <span className="relative">
        <Gift size={70} strokeWidth={1.4} className="wiggle text-berry" />
        <Sparkles size={20} className="sparkle absolute -right-4 -top-2 text-gold" />
        <Sparkles size={14} className="sparkle absolute -left-3 top-3 text-gold" style={{ animationDelay: "0.5s" }} />
      </span>
      <span className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="appear flex h-16 w-14 flex-col gap-0.5 rounded bg-white p-1 shadow" style={{ animationDelay: `${i * 0.4}s`, rotate: `${[-4, 3, -2][i]}deg` }}>
            <span className="flex flex-1 items-center justify-center rounded-sm bg-pine-light text-cream"><Camera size={16} /></span>
            <span className="h-1.5 rounded bg-ink/15" />
          </span>
        ))}
      </span>
    </>
  );
}

function ThanksArt() {
  return (
    <span className="relative flex flex-col items-center gap-2">
      <PartyPopper size={22} className="wiggle absolute -left-8 -top-3 text-berry" />
      <span className="appear rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm shadow">Thank you, Santa! 🎄</span>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft"><EyeOff size={13} /> No names, ever</span>
    </span>
  );
}
