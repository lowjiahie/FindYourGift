"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorText, supabase } from "./supabase";
import type { MyState, WallData } from "./types";

/** Player state: polls every 8 s and refreshes instantly when the host changes the phase. */
export function useGame(enabled: boolean) {
  const [state, setState] = useState<MyState | null>(null);
  const [wall, setWall] = useState<WallData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0); // server clock − local clock, ms
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const sb = supabase();
      const [s, w] = await Promise.all([sb.rpc("my_state"), sb.rpc("wall_data")]);
      if (s.error) throw s.error;
      setState(s.data as MyState);
      if (!w.error) setWall(w.data as WallData);
      const serverNow = (s.data as MyState).now;
      if (serverNow) setOffset(new Date(serverNow).getTime() - Date.now());
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from the server
    refresh();
    const t = setInterval(refresh, 8000);
    const ch = supabase()
      .channel("event-phase")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "event" }, () => refresh())
      .subscribe();
    return () => {
      clearInterval(t);
      supabase().removeChannel(ch);
    };
  }, [enabled, refresh]);

  return { state, wall, error, refresh, offset };
}

/** Re-renders every second; returns server-synced "now" in ms. */
export function useNow(offset = 0) {
  const [now, setNow] = useState(0); // set after mount, never during prerender
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return now + offset;
}
