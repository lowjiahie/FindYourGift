"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { errorText, supabase } from "@/lib/supabase";
import { useSession } from "@/lib/useAuth";
import { Button, Card, Snow, Spinner } from "@/components/ui";
import type { MyState } from "@/lib/types";

/** Sends each signed-in account to the right place: players → /play, host → /host. */
export default function Home() {
  const session = useSession();
  const router = useRouter();
  const [notInvited, setNotInvited] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session === undefined) return;
    if (session === null) {
      router.replace("/login");
      return;
    }
    supabase()
      .rpc("my_state")
      .then(({ data, error }) => {
        if (error) return setError(errorText(error));
        const s = data as MyState;
        if (s.is_admin) router.replace("/host");
        else if (s.invited) router.replace("/play" + window.location.search);
        else setNotInvited(session.user.email ?? "this email");
      });
  }, [session, router]);

  if (notInvited || error)
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
        <Snow />
        <Card className="relative flex flex-col gap-3">
          <h1 className="font-serif text-2xl font-bold">{error ? "Something went wrong" : "You're not on the guest list"}</h1>
          <p className="text-ink-soft">{error ?? `${notInvited} isn't on this event's list. Use the email your invite was sent to, or ask the host to add you.`}</p>
          <Button variant="line" onClick={() => supabase().auth.signOut().then(() => router.replace("/login"))}>
            Use another email
          </Button>
        </Card>
      </main>
    );

  return <Spinner label="Opening FindYourGift…" />;
}
