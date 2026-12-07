import { createClient } from "@supabase/supabase-js";

/** The hunter's hiding-spot photo, once their Santa or the host has unlocked it. */
export async function GET(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: "Sign in first" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return Response.json({ error: "Photo service is not configured" }, { status: 500 });

  const caller = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // The database decides: own gift only, and only once level 4 is unlocked.
  const ref = await caller.rpc("my_hint_photo");
  if (ref.error || !ref.data) return Response.json({ error: "Not unlocked yet" }, { status: 403 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const gift = await admin.from("assignments").select("spot_photo_path").eq("id", ref.data).single();
  if (gift.error || !gift.data.spot_photo_path) return new Response(null, { status: 404 });
  const photo = await admin.storage.from("spots").download(gift.data.spot_photo_path);
  if (photo.error || !photo.data) return Response.json({ error: "Could not load the photo" }, { status: 502 });
  return new Response(await photo.data.arrayBuffer(), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
