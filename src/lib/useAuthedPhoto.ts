"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useDemo } from "./demo";

/**
 * Private photos, kept in memory for the rest of the visit so switching tabs or
 * reopening a panel shows them straight away instead of downloading them again.
 * Keyed by API path; wiped when the signed-in user changes.
 */
const loaded = new Map<string, string>(); // path -> object URL
const pending = new Map<string, Promise<string>>();
const owner = new Map<string, object>(); // which download each pending path belongs to
let cacheUser: string | null | undefined;
let watching = false;

function clearAll() {
  for (const url of loaded.values()) URL.revokeObjectURL(url);
  loaded.clear();
  pending.clear();
  owner.clear();
}

function watchAuth() {
  if (watching) return;
  watching = true;
  supabase().auth.onAuthStateChange((_e, session) => {
    const id = session?.user.id ?? null;
    if (cacheUser !== undefined && id !== cacheUser) clearAll();
    cacheUser = id;
  });
}

/** Fetch a private photo once per visit and hand back an object URL for it. */
export function loadAuthedPhoto(path: string): Promise<string> {
  watchAuth();
  const hit = loaded.get(path);
  if (hit) return Promise.resolve(hit);
  const inFlight = pending.get(path);
  if (inFlight) return inFlight;
  const ticket = {};
  owner.set(path, ticket);
  const job = (async () => {
    const { data } = await supabase().auth.getSession();
    const res = await fetch(path, {
      headers: { Authorization: `Bearer ${data.session?.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(String(res.status));
    const url = URL.createObjectURL(await res.blob());
    if (owner.get(path) !== ticket) {
      // Forgotten (sign-out or a new upload) while downloading: don't keep it.
      URL.revokeObjectURL(url);
      throw new Error("stale");
    }
    loaded.set(path, url);
    return url;
  })();
  pending.set(path, job);
  const done = () => { if (owner.get(path) === ticket) { owner.delete(path); pending.delete(path); } };
  job.then(done, done);
  return job;
}

/** Drop cached photos whose path starts with this, e.g. after uploading a new one. */
export function forgetAuthedPhoto(prefix: string) {
  for (const [path, url] of loaded) {
    if (path.startsWith(prefix)) { URL.revokeObjectURL(url); loaded.delete(path); }
  }
  for (const path of [...pending.keys()]) if (path.startsWith(prefix)) { pending.delete(path); owner.delete(path); }
}

/** Load a private photo from one of our API routes, sending the signed-in token. */
export function useAuthedPhoto(path: string | null) {
  const [state, setState] = useState<{ path: string | null; src: string | null; failed: boolean }>(
    () => ({ path, src: path ? loaded.get(path) ?? null : null, failed: false }),
  );

  const demo = useDemo();

  useEffect(() => {
    if (!path || demo) return;
    let live = true;
    const attempt = (retry: boolean) => loadAuthedPhoto(path).then(
      (src) => { if (live) setState({ path, src, failed: false }); },
      (e: unknown) => {
        if (!live) return;
        // A newer photo replaced this download mid-way: fetch the new one.
        if (retry && e instanceof Error && e.message === "stale") void attempt(false);
        else setState({ path, src: null, failed: true });
      },
    );
    void attempt(true);
    return () => { live = false; };
  }, [path, demo]);

  if (!path) return { src: null, failed: false };
  if (demo) return { src: demo.photo, failed: false };
  // Path just changed: show the cached copy if we have one, else nothing until it loads.
  if (state.path !== path) return { src: loaded.get(path) ?? null, failed: false };
  return { src: state.src, failed: state.failed };
}
