"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useAuth";
import { supabase } from "@/lib/supabase";
import type { WallData } from "@/lib/types";
import { useNow } from "@/lib/useGame";
import { Spinner } from "@/components/ui";
import { WallView, type Recent } from "@/components/wall/WallView";

/** Big screen by the tree. Open it from the host account. Shows hunters only, never who sent what. */
export default function WallPage() {
  const router = useRouter();
  const session = useSession();
  const [wall, setWall] = useState<WallData | null>(null);
  const [notHost, setNotHost] = useState(false);
  const [offset, setOffset] = useState(0);
  const [toast, setToast] = useState<Recent | null>(null);
  const lastSeen = useRef<string | null>(null);
  const now = useNow(offset);

  const load = useCallback(async () => {
    const sb = supabase();
    const [w, admin] = await Promise.all([sb.rpc("wall_data"), sb.rpc("is_admin")]);
    if (admin.error || admin.data !== true) return setNotHost(true);
    if (w.error) return;
    const data = w.data as WallData;
    setWall(data);
    setOffset(new Date(data.now).getTime() - Date.now());
    // A new check-in since the last refresh gets the spotlight.
    const top = data.recent[0];
    const key = top ? `${top.number}-${top.checked_in_at}` : "";
    if (lastSeen.current !== null && key && key !== lastSeen.current) setToast(top);
    lastSeen.current = key;
  }, []);

  useEffect(() => {
    if (session === null) router.replace("/login");
    if (!session) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [session, router, load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  if (notHost) return <p className="p-10 text-xl">Open the big screen from the host account.</p>;
  if (!wall) return <Spinner label="Warming up the big screen…" />;

  return <WallView wall={wall} now={now} toast={toast} />;
}
