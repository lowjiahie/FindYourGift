"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** undefined = still loading, null = signed out */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => {
      data.subscription.unsubscribe();
      // Next keeps left pages alive with their state. Forget "signed out", or coming back
      // after signing in would bounce to the login page again.
      setSession((s) => s ?? undefined);
    };
  }, []);
  return session;
}

const PENDING_KEY = "fyg-pending-query";

/** Remember a deep link (e.g. scanned QR) across the login page. */
export function rememberPendingQuery() {
  if (window.location.search) localStorage.setItem(PENDING_KEY, window.location.search);
}

export function takePendingQuery(): URLSearchParams {
  const own = window.location.search;
  const saved = localStorage.getItem(PENDING_KEY);
  localStorage.removeItem(PENDING_KEY);
  return new URLSearchParams(own || saved || "");
}
