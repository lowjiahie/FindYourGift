"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { errorText, supabase } from "@/lib/supabase";
import { Button, Field, Snow } from "@/components/ui";
import { CompanyLogo, Lights } from "@/components/Festive";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("Christmas Gift Hunt");

  useEffect(() => {
    // Signed-out visitors may read only the event's name.
    supabase().rpc("event_title").then(({ data }) => {
      if (data) {
        setTitle(data as string);
        document.title = data as string;
      }
    });
  }, []);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // Only emails on the guest list (or hosts) may get a code.
      const res = await fetch("/api/login-code", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: email.trim() }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Could not send a code. Try again.");
      }
      const { error } = await supabase().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
      if (error) throw error;
      setStep("code");
    } catch (e2) {
      setError(errorText(e2));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error)
      setError(
        /expired|invalid/i.test(error.message)
          ? "That code has expired or was already used. Only the newest email's code works. Tap \"Start again\" to get a fresh one."
          : errorText(error),
      );
    else router.replace("/");
  }

  return (
    <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-7 p-6">
      <Snow />
      <div className="absolute inset-x-0 top-0"><Lights /></div>
      <div className="relative flex flex-col items-center gap-3 text-center">
        <TreeArt />
        <h1 className="break-words font-serif text-4xl font-bold">{title}</h1>
        <p className="max-w-xs text-cream/80">A Secret Santa treasure hunt. Everyone hides a gift, everyone hunts for one.</p>
      </div>

      <div className="relative">
        {step === "email" ? (
          <form onSubmit={sendCode} className="flex flex-col gap-3">
            <label htmlFor="email" className="text-sm font-semibold">Your email</label>
            <Field id="email" type="email" required autoComplete="email" inputMode="email" value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="the one your invite went to" />
            <Button disabled={busy}>{busy ? "Sending…" : "Email me a login code"}</Button>
          </form>
        ) : (
          <form onSubmit={verify} className="flex flex-col gap-3">
            <label htmlFor="code" className="text-sm font-semibold">Enter the 6-digit code sent to {email}</label>
            <Field id="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="123456"
              className="text-center text-2xl tracking-[0.4em]" />
            <Button disabled={busy || code.length < 6}>{busy ? "Checking…" : "Join the party"}</Button>
            <button type="button" onClick={() => { setStep("email"); setCode(""); }} className="min-h-11 text-sm font-semibold text-gold underline">
              Wrong email or no code? Start again
            </button>
          </form>
        )}
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-[#ffc2cc]">{error}</p>}
      </div>
      <p className="relative text-center text-sm text-cream/70">You stay signed in on this phone. No passwords.</p>
      <Link href="/guide" className="relative min-h-11 self-center text-sm font-semibold text-gold underline">New here? See how the gift hunt works</Link>
      <CompanyLogo className="relative self-center" />
    </main>
  );
}

function TreeArt() {
  return (
    <svg width="96" height="114" viewBox="0 0 112 132" aria-hidden="true">
      <path d="M56 6 L60 15 L70 16 L62 22 L65 32 L56 26 L47 32 L50 22 L42 16 L52 15 Z" fill="#D4A64A" />
      <path d="M56 30 L86 70 L72 70 L96 104 L16 104 L40 70 L26 70 Z" fill="#1E6B4F" />
      <path d="M56 30 L86 70 L72 70 L96 104 L56 104 Z" fill="#185A42" />
      <rect x="49" y="104" width="14" height="18" rx="2" fill="#6B4A2B" />
      <circle cx="46" cy="62" r="5" fill="#C8102E" />
      <circle cx="68" cy="84" r="5" fill="#D4A64A" />
      <circle cx="38" cy="92" r="5" fill="#FFF8EC" />
      <circle cx="78" cy="96" r="4" fill="#C8102E" />
    </svg>
  );
}
