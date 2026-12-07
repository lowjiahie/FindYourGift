import { Camera, Check, Gift, Lightbulb, Lock, QrCode, Search, StickyNote, type LucideIcon } from "lucide-react";

type Node = { label: string; icon: LucideIcon };

/** A row of linked icons: done ones gold, the next one glowing, the rest dim. */
function Track({ nodes, reached, label, light = false }: { nodes: Node[]; reached: number; label: string; light?: boolean }) {
  return (
    <ol className="flex" aria-label={label}>
      {nodes.map(({ label: name, icon: Icon }, i) => {
        const done = i < reached;
        const next = i === reached;
        return (
          <li key={name} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
            {i > 0 && (
              <span aria-hidden="true" className={`absolute right-[calc(50%+20px)] top-[19px] h-0.5 w-[calc(100%-40px)] transition-colors duration-500 ${done ? "bg-gold" : light ? "bg-ink/15" : "bg-cream/20"}`} />
            )}
            <span className={`relative flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-500 ${
              done ? "pop border-gold bg-gold text-[#1b140a]" : next ? "glow border-gold text-gold" : light ? "border-ink/20 text-ink/35" : "border-cream/25 text-cream/45"}`}>
              {done || next ? <Icon size={18} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
            </span>
            <span className={`text-[11px] font-semibold leading-tight ${done ? "" : next ? "text-gold" : light ? "text-ink/45" : "text-cream/50"}`}>{name}</span>
            <span className="sr-only">{done ? "unlocked" : next ? "next" : "locked"}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** What the hunter can see: note, hint 2, hint 3, photo. `level` is 1–4. */
export function HintLadder({ level, light }: { level: number; light?: boolean }) {
  const nodes = [
    { label: "Note", icon: StickyNote },
    { label: "Hint 2", icon: Lightbulb },
    { label: "Hint 3", icon: Lightbulb },
    { label: "Photo", icon: Camera },
  ];
  return <Track nodes={nodes} reached={Math.min(4, Math.max(0, level))} label="Clues unlocked" light={light} />;
}

/** Where a hunt is at: searching, card found, gift claimed. */
export function HuntTrack({ found, claimed, started }: { found: boolean; claimed: boolean; started: boolean }) {
  const nodes = [
    { label: "Searching", icon: Search },
    { label: "Card found", icon: QrCode },
    { label: "Gift claimed", icon: Gift },
  ];
  return <Track nodes={nodes} reached={!started ? -1 : claimed ? 3 : found ? 2 : 0} label="Hunt progress" />;
}

/** Section heading with an icon in a circle, ticked when that part is done. */
export function SectionTitle({ icon: Icon, done, children }: { icon: LucideIcon; done?: boolean; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2.5 text-base font-bold">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${done ? "bg-gold text-[#1b140a]" : "bg-cream/10 text-gold"}`}>
        {done ? <Check key="done" size={17} strokeWidth={3} className="pop" aria-hidden="true" /> : <Icon size={17} aria-hidden="true" />}
      </span>
      {children}
      {done && <span className="sr-only">(done)</span>}
    </h2>
  );
}

/** Small rounded label with an icon. */
export function Chip({ icon: Icon, children, tone = "dim" }: { icon: LucideIcon; children: React.ReactNode; tone?: "dim" | "gold" | "berry" }) {
  const cls = tone === "gold" ? "bg-gold/20 text-gold" : tone === "berry" ? "bg-berry/25 text-[#ffc2cc]" : "bg-cream/10 text-cream/80";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold ${cls}`}>
      <Icon size={14} aria-hidden="true" /> {children}
    </span>
  );
}
