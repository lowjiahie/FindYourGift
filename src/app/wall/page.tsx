"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useAuth";
import { checkinPhotoUrl, supabase } from "@/lib/supabase";
import { clock, num } from "@/lib/format";
import type { WallData } from "@/lib/types";
import { useNow } from "@/lib/useGame";
import { QR } from "@/components/QR";
import { CompanyLogo } from "@/components/Festive";
import { Icon, Spinner } from "@/components/ui";

/** Big screen by the tree. Open it from the host account. Shows hunters only, never who sent what. */
export default function WallPage() {
  const router = useRouter();
  const session = useSession();
  const [wall, setWall] = useState<WallData | null>(null);
  const [code, setCode] = useState<{ code: string; seconds_left: number } | null>(null);
  const [notHost, setNotHost] = useState(false);
  const [origin, setOrigin] = useState("");
  const [offset, setOffset] = useState(0);
  const now = useNow(offset);

  const load = useCallback(async () => {
    const sb = supabase();
    const [w, c] = await Promise.all([sb.rpc("wall_data"), sb.rpc("host_checkin_code")]);
    if (c.error) return setNotHost(true);
    setCode(c.data);
    if (!w.error) {
      setWall(w.data as WallData);
      setOffset(new Date((w.data as WallData).now).getTime() - Date.now());
    }
  }, []);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- needs window
    setOrigin(process.env.NEXT_PUBLIC_SITE_URL || window.location.origin);
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [session, router, load]);

  if (notHost) return <p className="p-10 text-xl">Open the big screen from the host account.</p>;
  if (!wall || !code) return <Spinner label="Warming up the big screen…" />;

  const start = wall.event.hunt_started_at ? new Date(wall.event.hunt_started_at).getTime() : null;
  const pct = wall.total ? (wall.checked_in / wall.total) * 100 : 0;
  const hunting = wall.event.phase === "hunting";
  const latest = wall.recent[0];
  const rest = wall.recent.slice(1, 4);
  const qrUrl = `${origin}/play?tab=tree&c=${code.code}`;

  return (
    <main className="grid min-h-dvh grid-cols-1 gap-10 p-10 lg:grid-cols-[360px_minmax(0,1fr)_320px]">
      <section className="flex flex-col gap-7">
        <Link href="/host" className="flex min-h-11 items-center self-start rounded-xl border-[1.5px] border-cream/35 bg-cream/5 px-4 text-sm font-semibold hover:bg-cream/15">
          ← Host dashboard
        </Link>
        <CompanyLogo className="self-start" />
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-gold">Live from the tree</p>
          <h1 className="font-serif text-5xl font-bold leading-tight">{wall.event.name}</h1>
        </div>
        <div className="flex flex-col gap-3">
          <p className="flex items-baseline gap-3">
            <span className="font-serif text-8xl font-bold leading-none text-gold">{wall.checked_in}</span>
            <span className="text-2xl text-cream/85">/ {wall.total} claimed</span>
          </p>
          <div className="h-3.5 overflow-hidden rounded-full bg-cream/10"><div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${pct}%` }} /></div>
          <p className="text-cream/80">
            {wall.event.phase === "hiding" && `${wall.hidden} of ${wall.total} gifts hidden. The hunt starts soon!`}
            {hunting && start && `Hunt time ${clock((now - start) / 1000)}`}
            {wall.event.phase === "ended" && "That's a wrap. Merry Christmas!"}
          </p>
        </div>
        {hunting && (
          <div className="mt-auto flex items-center gap-5 rounded-3xl bg-cream p-5 text-ink">
            <QR value={qrUrl} size={150} label="Check-in QR code" />
            <div className="flex flex-col gap-1.5">
              <p className="text-lg font-bold">Found your QR card?</p>
              <p className="text-sm text-ink-soft">Grab the gift with your private code, then scan this in the Tree tab to check in.</p>
              <p className="font-mono text-xl font-bold tracking-[0.2em]">{code.code}</p>
              <p className="text-xs text-ink-soft">New code in {code.seconds_left}s</p>
            </div>
          </div>
        )}
      </section>

      <section className="flex min-w-0 flex-col gap-4">
        <h2 className="font-serif text-3xl font-bold">Photo wall</h2>
        {wall.recent.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-3xl border-2 border-dashed border-cream/25 p-10 text-center text-xl text-cream/70">
            The first gift to be claimed shows up here.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5 md:grid-cols-3 xl:grid-cols-4">
            {wall.recent.map((r, i) => {
              const url = checkinPhotoUrl(r.photo);
              return (
                <figure key={r.number} className="flex flex-col gap-1.5 rounded-md bg-cream p-2.5 pb-2 shadow-xl" style={{ transform: `rotate(${[-2, 1.5, -1, 2, 1, -2.5][i % 6]}deg)` }}>
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL
                    <img src={url} alt={`${r.name} at the tree`} className="aspect-square w-full rounded object-cover" />
                  ) : (
                    <div className="flex aspect-square w-full items-center justify-center rounded bg-pine-light text-cream"><Icon name="gift" size={56} /></div>
                  )}
                  <figcaption className="text-center font-hand text-2xl leading-none text-sticky-ink">{r.name.split(" ")[0]} · {num(r.number)}</figcaption>
                </figure>
              );
            })}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <h2 className="font-serif text-3xl font-bold">Just checked in</h2>
          {latest ? (
            <div key={latest.number} className="pop flex flex-col gap-1 rounded-2xl bg-berry p-4">
              <p className="text-lg"><strong>{latest.name.split(" ")[0]} {num(latest.number)}</strong>{latest.seconds != null ? ` found their gift in ${clock(latest.seconds)}` : " found their gift"}</p>
              {latest.thanks && <p className="font-hand text-2xl">&ldquo;To my Secret Santa: {latest.thanks}&rdquo;</p>}
            </div>
          ) : (
            <p className="text-cream/70">Nobody yet.</p>
          )}
          {rest.map((r) => (
            <p key={r.number} className="flex justify-between border-b border-cream/15 py-2">
              <span>{r.name.split(" ")[0]} {num(r.number)} checked in</span>
            </p>
          ))}
        </div>
        <div className="mt-auto flex flex-col gap-3">
          <h2 className="font-serif text-3xl font-bold">Awards so far</h2>
          <Award title="Fastest finder" value={wall.fastest ? `${wall.fastest.name.split(" ")[0]} ${num(wall.fastest.number)} · ${clock(wall.fastest.seconds)}` : "Up for grabs"} />
          <Award title="Still hidden" value={plural(wall.total - wall.found, "gift")} />
          <Award title="Most clues sent" value={wall.most_clues ? `The Santa of ${num(wall.most_clues.hunter_number)} · ${plural(wall.most_clues.count, "message")}` : "Nobody yet"} />
        </div>
      </section>
    </main>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Award({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl bg-cream/5 px-4 py-3">
      <p className="text-xs font-bold uppercase tracking-wide text-gold">{title}</p>
      <p className="text-lg">{value}</p>
    </div>
  );
}
