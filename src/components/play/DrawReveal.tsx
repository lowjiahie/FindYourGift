"use client";

import { useEffect, useState } from "react";
import { num } from "@/lib/format";
import { Button } from "@/components/ui";

export function DrawReveal({ me, santaFor, onDone }: { me: number; santaFor: number; onDone: () => void }) {
  const [rolling, setRolling] = useState(true);
  const [a, setA] = useState(1);
  const [b, setB] = useState(2);

  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      n++;
      setA(1 + Math.floor(Math.random() * 40));
      setB(1 + Math.floor(Math.random() * 40));
      if (n > 18) {
        clearInterval(t);
        setRolling(false);
      }
    }, 90);
    return () => clearInterval(t);
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Your numbers" className="fixed inset-0 z-50 flex items-center justify-center bg-pine p-6 text-center">
      {rolling ? (
        <div className="flex flex-col items-center gap-5">
          <h2 className="font-serif text-3xl font-bold">Shaking the hat…</h2>
          <div className="flex gap-4" aria-hidden="true">
            <div className="flex h-36 w-28 items-center justify-center rounded-2xl bg-cream font-serif text-5xl font-bold text-pine">{num(a)}</div>
            <div className="flex h-36 w-28 items-center justify-center rounded-2xl bg-berry font-serif text-5xl font-bold text-white">{num(b)}</div>
          </div>
        </div>
      ) : (
        <div className="pop flex w-full max-w-sm flex-col gap-4">
          <h2 className="font-serif text-3xl font-bold">Your numbers are in</h2>
          <div className="flex items-center gap-4 rounded-3xl bg-cream p-5 text-left text-ink">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-pine font-serif text-4xl font-bold text-gold">{num(me)}</div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">You are</p>
              <p className="text-[15px] leading-snug">A QR card marked <strong>{num(me)}</strong> will be hidden for you. Find it to unlock your gift.</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-3xl bg-berry p-5 text-left text-white">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-cream font-serif text-4xl font-bold text-berry">{num(santaFor)}</div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#ffe0e5]">You send a gift to</p>
              <p className="text-[15px] leading-snug">Just a number. Buy a gift for <strong>{num(santaFor)}</strong>, hide their QR card and leave a sticky note.</p>
            </div>
          </div>
          <p className="text-sm text-cream/75">Nobody knows who anyone is, and it stays that way.</p>
          <Button onClick={onDone}>Let&apos;s go</Button>
        </div>
      )}
    </div>
  );
}
