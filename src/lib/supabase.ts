"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Browser Supabase client. All game rules are enforced in the database. */
export function supabase(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env.local.");
    }
    client = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}

export function errorText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong. Try again.";
}

export function checkinPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase().storage.from("checkins").getPublicUrl(path).data.publicUrl;
}

export function giftPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase().storage.from("gifts").getPublicUrl(path).data.publicUrl;
}
