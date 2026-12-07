"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";

/** Load a private photo from one of our API routes, sending the signed-in token. */
export function useAuthedPhoto(path: string | null) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;
    (async () => {
      try {
        const { data } = await supabase().auth.getSession();
        const res = await fetch(path, {
          headers: { Authorization: `Bearer ${data.session?.access_token}` },
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error(String(res.status));
        objectUrl = URL.createObjectURL(await res.blob());
        if (!controller.signal.aborted) setSrc(objectUrl);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    })();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  return { src: path ? src : null, failed };
}
