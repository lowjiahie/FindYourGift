import { Gift, Snowflake, Sparkles, Star, TreePine } from "lucide-react";

/** A string of twinkling fairy lights. Decorative only. */
export function Lights() {
  const colors = ["#ff5a6e", "#ffd166", "#7ee0a8", "#8ecbff"];
  return (
    <div aria-hidden="true" className="lights">
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} style={{ color: colors[i % colors.length], animationDelay: `${(i % 4) * 0.35}s`, marginTop: i % 2 ? 5 : 1 }} />
      ))}
    </div>
  );
}

/** One-off shower of ornaments for the happy moments: gift found, checked in. */
export function Celebrate() {
  const shapes = [Gift, Star, Snowflake, TreePine, Sparkles];
  const colors = ["#ff5a6e", "#ffd166", "#fff8ec", "#7ee0a8"];
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 24 }, (_, i) => {
        const Shape = shapes[i % shapes.length];
        return (
          <span key={i} className="confetti" style={{ left: `${(i * 41) % 100}%`, color: colors[i % colors.length], animationDelay: `${(i % 8) * 0.12}s` }}>
            <Shape size={14 + (i % 3) * 6} />
          </span>
        );
      })}
    </div>
  );
}

/** Company logo on a white chip, so the blue stays readable on dark green. */
export function CompanyLogo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex rounded-xl bg-white px-3 py-2 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
      <img src="/techcasys-logo.png" alt="Techcasys" width={120} height={36} />
    </span>
  );
}
