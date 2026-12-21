"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useAuth";
import { supabase } from "@/lib/supabase";
import type { EventInfo } from "@/lib/types";
import { Notice, Spinner } from "@/components/ui";
import { DemoHunt } from "@/components/host/DemoHunt";

/** Host-only walkthrough for the big screen: the real player screens, made-up data, nothing saved. */
export default function DemoPage() {
  const router = useRouter();
  const session = useSession();
  const [ev, setEv] = useState<EventInfo | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    const sb = supabase();
    // Same check as the host dashboard: only hosts may run host_overview.
    Promise.all([sb.rpc("host_overview"), sb.from("event").select("*").eq("id", 1).single()]).then(([o, e]) => {
      setAllowed(!o.error);
      if (!o.error) setEv((e.data as EventInfo | null) ?? { name: "Christmas Gift Hunt", phase: "setup" });
    });
  }, [session, router]);

  if (allowed === false)
    return (
      <main className="mx-auto flex max-w-md flex-1 flex-col justify-center gap-4 p-6">
        <Notice tone="error">The demo is for hosts only.</Notice>
      </main>
    );
  if (!ev) return <Spinner />;
  return <DemoHunt ev={ev} />;
}
