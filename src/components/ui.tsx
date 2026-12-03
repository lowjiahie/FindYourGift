import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "gold" | "ghost" | "line";
const variants: Record<Variant, string> = {
  primary: "bg-berry text-white hover:bg-berry-dark",
  gold: "bg-gold text-[#1b140a] hover:bg-gold-light",
  ghost: "bg-transparent text-cream border-[1.5px] border-cream/40 hover:bg-cream/10",
  line: "bg-transparent text-pine border-[1.5px] border-pine hover:bg-pine/5",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-cream p-5 text-ink ${className}`}>{children}</div>;
}

export function Eyebrow({ children, className = "text-gold" }: { children: ReactNode; className?: string }) {
  return <p className={`text-xs font-bold uppercase tracking-[0.08em] ${className}`}>{children}</p>;
}

export function Field(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`min-h-12 w-full rounded-xl border-[1.5px] border-[#c9bfae] bg-white px-4 text-base text-ink placeholder:text-ink-soft/60 ${props.className ?? ""}`}
    />
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" | "ok" }) {
  const cls =
    tone === "error" ? "bg-berry/15 text-[#ffc2cc]" : tone === "ok" ? "bg-gold/15 text-cream" : "bg-cream/10 text-cream/85";
  return (
    <p role={tone === "error" ? "alert" : undefined} className={`rounded-2xl px-4 py-3 text-sm ${cls}`}>
      {children}
    </p>
  );
}

export function Snow() {
  const flakes = [8, 21, 35, 49, 63, 77, 90];
  return (
    <div aria-hidden="true">
      {flakes.map((left, i) => (
        <span key={left} className="flake" style={{ left: `${left}%`, animationDelay: `${-i * 1.4}s`, width: i % 2 ? 4 : 6, height: i % 2 ? 4 : 6 }} />
      ))}
    </div>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center p-10 text-cream/75" role="status">
      {label}
    </div>
  );
}

type IconName = "home" | "search" | "gift" | "tree" | "send" | "camera" | "qr" | "lock" | "check" | "flame" | "snow" | "sun" | "bell" | "bulb" | "x" | "print";
const paths: Record<IconName, ReactNode> = {
  home: (<><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></>),
  search: (<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>),
  gift: (<><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18" /><path d="M12 8c-2-4-6-4-6-1s4 1 6 1c2 0 6 2 6-1s-4-3-6 1" /></>),
  tree: (<><path d="M12 2l5 7h-3l4 6h-4l3 5H7l3-5H6l4-6H7z" /><path d="M12 20v2" /></>),
  send: (<><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4z" /></>),
  camera: (<><path d="M4 7h3l2-3h6l2 3h3v13H4z" /><circle cx="12" cy="13" r="4" /></>),
  qr: (<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></>),
  lock: (<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></>),
  check: <path d="M5 12l5 5L20 7" />,
  flame: <path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" />,
  snow: <path d="M12 2v20M4 7l16 10M20 7L4 17" />,
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>),
  bell: (<><path d="M6 16V11a6 6 0 0112 0v5l2 2H4z" /><path d="M10 21h4" /></>),
  bulb: <path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  print: (<><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></>),
};

export function Icon({ name, size = 22, stroke = 2, className = "" }: { name: IconName; size?: number; stroke?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {paths[name]}
    </svg>
  );
}
