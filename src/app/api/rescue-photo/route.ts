import { createClient } from "@supabase/supabase-js";

/** Stream a rescue photo without disclosing the Santa's storage path or ID. */
export async function GET(request: Request) {
  const number = Number(new URL(request.url).searchParams.get("number"));
  if (!Number.isSafeInteger(number) || number < 1) {
    return Response.json({ error: "Invalid player number" }, { status: 400 });
  }
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: "Sign in first" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) {
    return Response.json({ error: "Photo service is not configured" }, { status: 500 });
  }
  const caller = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Apply exactly the same host and own-gift checks as the rescue panel.
  const rescue = await caller.rpc("host_rescue", { p_number: number });
  if (rescue.error) {
    console.error("rescue-photo denied:", rescue.error.code, rescue.error.message, (rescue.error as { details?: string }).details);
    return Response.json({ error: "Rescue photo access denied" }, { status: 403 });
  }
  if (!rescue.data?.has_spot_photo) return new Response(null, { status: 404 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const player = await admin.from("participants").select("id").eq("number", number).single();
  if (player.error) return new Response(null, { status: 404 });
  const gift = await admin.from("assignments").select("spot_photo_path")
    .eq("id", rescue.data.photo_ref).eq("recipient_id", player.data.id).single();
  if (gift.error || !gift.data.spot_photo_path) return new Response(null, { status: 404 });
  const photo = await admin.storage.from("spots").download(gift.data.spot_photo_path);
  if (photo.error || !photo.data) {
    return Response.json({ error: "Could not load the rescue photo" }, { status: 502 });
  }
  return new Response(await photo.data.arrayBuffer(), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
