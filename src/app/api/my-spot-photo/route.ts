import { createClient } from "@supabase/supabase-js";

/** The Santa's own hiding-spot photo, so they can look at what they uploaded. */
export async function GET(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: "Sign in first" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return Response.json({ error: "Photo service is not configured" }, { status: 500 });

  const caller = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const user = await caller.auth.getUser(token);
  if (user.error || !user.data.user) return Response.json({ error: "Sign in first" }, { status: 401 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const me = await admin.from("participants").select("id").eq("user_id", user.data.user.id).maybeSingle();
  if (me.error || !me.data) return new Response(null, { status: 404 });
  // Only the gift this player is the Santa of.
  const gift = await admin.from("assignments").select("spot_photo_path").eq("santa_id", me.data.id).maybeSingle();
  if (gift.error || !gift.data?.spot_photo_path) return new Response(null, { status: 404 });
  const photo = await admin.storage.from("spots").download(gift.data.spot_photo_path);
  if (photo.error || !photo.data) return Response.json({ error: "Could not load the photo" }, { status: 502 });
  return new Response(await photo.data.arrayBuffer(), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
