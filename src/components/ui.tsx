import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Bell, Camera, Check, Flame, Gift, House, Lightbulb, Lock, Printer, QrCode, Search, Send, Snowflake, Sun, TreePine, X } from "lucide-react";

type Variant = "primary" | "gold" | "ghost" | "line";
const variants: Record<Variant, string> = {
  primary: "bg-berry text-white hover:bg-berry-dark",
  gold: "bg-gold text-[#1b140a] hover:bg-gold-light",
  ghost: "bg-transparent text-cream border border-cream/30 hover:bg-cream/10",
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
      className={`inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold transition duration-150 enabled:active:scale-[0.98] motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  );
}

export function Eyebrow({ children, className = "text-gold" }: { children: ReactNode; className?: string }) {
  return <p className={`text-sm font-medium ${className}`}>{children}</p>;
}

export function Field(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`min-h-12 w-full rounded-lg border-[1.5px] border-[#c9bfae] bg-white px-4 text-base text-ink placeholder:text-ink-soft/60 ${props.className ?? ""}`}
    />
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" | "ok" }) {
  const cls =
    tone === "error" ? "bg-berry/15 text-[#ffc2cc]" : tone === "ok" ? "bg-gold/15 text-cream" : "bg-cream/10 text-cream/85";
  return (
    <p role={tone === "error" ? "alert" : undefined} className={`rounded-lg px-4 py-3 text-sm ${cls}`}>
      {children}
    </p>
  );
}

export function Snow() {
  const flakes = [6, 18, 31, 47, 62, 76, 90];
  return (
    <div aria-hidden="true">
      {flakes.map((left, i) => (
        <span key={left} className="flake" style={{ left: `${left}%`, animationDelay: `${-i * 2.1}s`, animationDuration: `${11 + (i % 3) * 3}s` }}>
          <Snowflake size={i % 2 ? 10 : 15} />
        </span>
      ))}
    </div>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[40dvh] flex-1 flex-col items-center justify-center gap-3 p-10 text-cream/75" role="status">
      <Gift size={40} aria-hidden="true" className="wiggle text-gold" />
      {label}
    </div>
  );
}

// Icons from https://lucide.dev
const icons = {
  home: House, search: Search, gift: Gift, tree: TreePine, send: Send, camera: Camera, qr: QrCode, lock: Lock,
  check: Check, flame: Flame, snow: Snowflake, sun: Sun, bell: Bell, bulb: Lightbulb, x: X, print: Printer,
};

export function Icon({ name, size = 22, stroke = 2, className = "" }: { name: keyof typeof icons; size?: number; stroke?: number; className?: string }) {
  const Glyph = icons[name];
  return <Glyph size={size} strokeWidth={stroke} aria-hidden="true" className={className} />;
}
