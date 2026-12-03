import { createClient } from "@supabase/supabase-js";

/**
 * POST /api/invite  — host only.
 * Body: { ids?: string[] }  (default: everyone who hasn't joined yet)
 * Sends each guest an invite email (Supabase "Invite user" template).
 * Guests who already have an account get a fresh login code instead.
 */
export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  if (!url || !anon || !service) {
    return Response.json({ error: "Server is missing SUPABASE_SERVICE_ROLE_KEY. See README." }, { status: 500 });
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "Sign in first" }, { status: 401 });

  // Check the caller is a host, using their own token (RLS-safe).
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: isAdmin } = await asCaller.rpc("is_admin");
  if (!isAdmin) return Response.json({ error: "Host only" }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as { ids?: string[] };
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  let q = admin.from("participants").select("id, name, email, user_id");
  q = body.ids?.length ? q.in("id", body.ids) : q.is("user_id", null);
  const { data: guests, error } = await q;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const results: { email: string; ok: boolean; via: "invite" | "code"; error?: string }[] = [];
  for (const g of guests ?? []) {
    const inv = await admin.auth.admin.inviteUserByEmail(g.email, { redirectTo: site, data: { name: g.name } });
    if (!inv.error) {
      results.push({ email: g.email, ok: true, via: "invite" });
      continue;
    }
    // Already has an account → send a normal login code email.
    const otp = await asCaller.auth.signInWithOtp({ email: g.email, options: { shouldCreateUser: false, emailRedirectTo: site } });
    results.push({ email: g.email, ok: !otp.error, via: "code", error: otp.error?.message ?? undefined });
  }
  return Response.json({ sent: results.filter((r) => r.ok).length, results });
}
