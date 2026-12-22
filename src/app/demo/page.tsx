"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useAuth";
import { errorText, supabase } from "@/lib/supabase";
import type { EventInfo, MyState } from "@/lib/types";
import { Notice, Spinner } from "@/components/ui";
import { DemoHunt } from "@/components/DemoHunt";

/** Party plan and walkthrough, for hosts (big screen) and players (phone): the real player screens, made-up data, nothing saved. */
export default function DemoPage() {
  const router = useRouter();
  const session = useSession();
  const [view, setView] = useState<{ ev: EventInfo; host: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    const sb = supabase();
    sb.rpc("my_state").then(async ({ data, error }) => {
      if (error) return setError(errorText(error));
      const s = data as MyState;
      if (!s.is_admin && !s.invited) return router.replace("/");
      if (!s.is_admin) return setView({ ev: s.event, host: false });
      // A host who isn't playing only gets the event's name and phase from my_state.
      const e = await sb.from("event").select("*").eq("id", 1).single();
      setView({ ev: (e.data as EventInfo | null) ?? s.event, host: true });
    });
  }, [session, router]);

  if (error)
    return (
      <main className="mx-auto flex max-w-md flex-1 flex-col justify-center gap-4 p-6">
        <Notice tone="error">{error}</Notice>
      </main>
    );
  if (!view) return <Spinner />;
  return <DemoHunt ev={view.ev} back={view.host ? { href: "/host", label: "Dashboard" } : { href: "/play", label: "Back" }} />;
}
