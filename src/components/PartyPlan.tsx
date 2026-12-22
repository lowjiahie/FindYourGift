import { ArrowRight, Camera, Gift, Megaphone, PartyPopper, QrCode, TreePine, Utensils, type LucideIcon } from "lucide-react";

/** What happens between 1:00 and 2:00. `photos` is how many prints to draw; 0 is the QR card itself. */
const huntStops: { icon: LucideIcon; title: string; note: string; photos: number }[] = [
  { icon: QrCode, title: "Find your card", note: "Scan it in the app", photos: 0 },
  { icon: TreePine, title: "Redeem and check in", note: "1 check-in photo at the tree", photos: 1 },
  { icon: Camera, title: "Photo booth", note: "1 photo", photos: 1 },
  { icon: Gift, title: "Open your gift", note: "Snap a few photos for the gift photo wall", photos: 3 },
];

/** First page of the demo: the whole party on one timeline. Sideways on the big screen, stacked on small ones. */
export function PartyPlan({ name }: { name: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto lg:gap-[6vh] lg:justify-center">
      <div>
        <p className="text-[clamp(18px,1.8vw,32px)] font-semibold text-gold">{name}</p>
        <h1 className="font-serif text-[34px] lg:text-[clamp(40px,5vw,88px)] font-bold leading-[1.05]">Party day plan</h1>
      </div>

      <ol className="flex flex-col lg:grid lg:grid-cols-[1fr_1fr_3.7fr_0.9fr]">
        <Hour time="12:30 PM" title="Lunch" delay={0}>
          <Spot icon={Utensils} note="Catering is served" />
        </Hour>
        <Hour time="12:50 PM" title="Briefing" delay={0.15}>
          <Spot icon={Megaphone} note="How the game works" />
        </Hour>
        <Hour time="1:00 PM" title="The game starts" delay={0.3}>
          <ol className="flex flex-col gap-3.5 lg:flex-row lg:gap-0">
            {huntStops.map((s, i) => (
              <li key={s.title} className="pop relative flex items-center gap-5 lg:flex-1 lg:items-start lg:gap-0"
                style={{ animationDelay: `${0.45 + i * 0.15}s`, animationFillMode: "both" }}>
                <div className="flex items-center gap-5 lg:flex-1 lg:flex-col lg:items-start lg:gap-[2.4vh]">
                  <Print icon={s.icon} photos={s.photos} tilt={i % 2 ? 2 : -2} />
                  <div className="lg:pr-3">
                    <p className="text-[clamp(18px,1.55vw,30px)] font-bold leading-tight">{s.title}</p>
                    <p className="mt-1 text-[clamp(16px,1.25vw,24px)] leading-snug text-cream/75">{s.note}</p>
                  </div>
                </div>
                {i < huntStops.length - 1 && (
                  <ArrowRight aria-hidden="true" className="absolute right-[1.2vw] top-[3vw] hidden h-[2vw] w-[2vw] text-gold lg:block" />
                )}
              </li>
            ))}
          </ol>
        </Hour>
        <Hour time="2:00 PM" title="The end" delay={1.05} last>
          <Spot icon={PartyPopper} note="Merry Christmas!" />
        </Hour>
      </ol>
    </div>
  );
}

/** One time on the rail, with what happens from then on. */
function Hour({ time, title, delay, last, children }: { time: string; title: string; delay: number; last?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative pb-6 pl-9 last:pb-0 lg:pb-0 lg:pl-0">
      {!last && <span aria-hidden="true" className="absolute bottom-0 left-[9px] top-4 w-0.5 bg-gold/50 lg:hidden" />}
      <span aria-hidden="true" className="absolute left-0 top-2.5 h-5 w-5 rounded-full bg-gold lg:hidden" />
      <div className="pop" style={{ animationDelay: `${delay}s`, animationFillMode: "both" }}>
        <p className="whitespace-nowrap font-serif text-[26px] lg:text-[clamp(22px,2.2vw,44px)] font-bold leading-tight lining-nums text-gold">{time}</p>
      </div>
      <div aria-hidden="true" className="my-[2vh] hidden items-center lg:flex">
        <span className="h-5 w-5 shrink-0 rounded-full bg-gold" />
        {!last && <span className="h-0.5 flex-1 bg-gold/50" />}
      </div>
      <h2 className="mb-2.5 font-serif text-[clamp(24px,2.2vw,42px)] font-bold leading-tight lg:mb-[3vh]">{title}</h2>
      {children}
    </li>
  );
}

const box = "flex h-14 w-14 shrink-0 items-center justify-center lg:h-[8vw] lg:w-[8vw]";

/** Lunch and the end: no photo to take, so just an icon on a disc. */
function Spot({ icon: I, note }: { icon: LucideIcon; note: string }) {
  return (
    <div className="flex items-center gap-5 lg:flex-col lg:items-start lg:gap-[2.4vh]">
      <span className={`${box} rounded-full bg-pine-light text-cream`}><I className="h-1/2 w-1/2" strokeWidth={1.6} aria-hidden="true" /></span>
      <p className="text-[clamp(16px,1.25vw,24px)] leading-snug text-cream/75 lg:pr-3">{note}</p>
    </div>
  );
}

/** A photo print per photo to take, stacked when there are several. The QR card has no photo frame. */
function Print({ icon: I, photos, tilt }: { icon: LucideIcon; photos: number; tilt: number }) {
  return (
    <span className={`${box} relative`} aria-hidden="true">
      {Array.from({ length: Math.max(0, photos - 1) }, (_, i) => (
        <span key={i} className="absolute inset-0 rounded-md border border-ink/20 bg-cream shadow-lg" style={{ rotate: `${tilt + (i + 1) * 9}deg` }} />
      ))}
      <span className="absolute inset-0 flex rounded-md bg-cream p-[8%] shadow-lg" style={{ rotate: `${tilt}deg` }}>
        <span className={`flex flex-1 items-center justify-center rounded-sm ${photos ? "mb-[14%] bg-pine-light text-cream" : "text-ink"}`}>
          <I className={photos ? "h-3/5 w-3/5" : "h-full w-full"} strokeWidth={1.6} />
        </span>
      </span>
    </span>
  );
}
