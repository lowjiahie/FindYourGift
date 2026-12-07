import { createClient } from "@supabase/supabase-js";

/**
 * POST /api/login-code  { email }
 * Lets an email ask for a login code only if it is on the guest list or is a host.
 * It makes sure that email has an account; the browser then asks Supabase for the
 * code with shouldCreateUser: false, so unknown emails never get one.
 * (Turn off "Allow new users to sign up" in Supabase to block direct sign-ups too.)
 */
export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return Response.json({ error: "Sign-in is not configured" }, { status: 500 });

  const body = (await request.json().catch(() => ({}))) as { email?: unknown };
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
    return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const [guest, hosts] = await Promise.all([
    admin.from("participants").select("id").eq("email", email).maybeSingle(),
    admin.from("admins").select("email"),
  ]);
  if (guest.error || hosts.error) return Response.json({ error: "Could not check the guest list. Try again." }, { status: 502 });
  const listed = !!guest.data || (hosts.data ?? []).some((h) => h.email.toLowerCase() === email);
  if (!listed) {
    return Response.json({ error: "This email is not on the guest list. Use the email your invite went to, or ask the host." }, { status: 403 });
  }

  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.error && !/already|exists|registered/i.test(created.error.message)) {
    console.error("login-code createUser:", created.error.message);
    return Response.json({ error: "Could not prepare your account. Try again." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
