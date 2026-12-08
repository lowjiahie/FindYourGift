import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import { inviteEmail } from "@/lib/inviteEmail";

// A batch of a few emails can take several seconds over Gmail.
export const maxDuration = 60;

const MAX_BATCH = 10;

/** A short reason the host can act on, from an SMTP error. */
function reason(e: unknown): string {
  const err = e as { code?: string; responseCode?: number; message?: string };
  if (err.code === "EENVELOPE" || err.responseCode === 553 || err.responseCode === 501) return "invalid email address";
  if (err.responseCode === 550 || err.responseCode === 552) return "address rejected by the mail server";
  if (err.responseCode === 421 || err.responseCode === 454 || err.responseCode === 452) return "Gmail sending limit reached, retry later";
  if (err.code === "ETIMEDOUT" || err.code === "ECONNECTION" || err.code === "ESOCKET") return "mail server timed out, retry";
  return "could not send";
}

/**
 * POST /api/invite  — host only.  Body: { ids: string[] }  (up to 10 at a time)
 * Emails each guest a heads-up that they're invited, with a link to the site. No login
 * code and no magic link: guests sign in themselves and get a code then.
 * Each guest's result is saved (invited_at / invite_error); one failure never stops the rest.
 *
 * Needs SMTP_USER and SMTP_PASS (a Gmail address and its app password).
 * Optional: SMTP_HOST, SMTP_PORT, SMTP_FROM_NAME.
 */
export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const { SMTP_USER, SMTP_PASS } = process.env;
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

  if (!SMTP_USER || !SMTP_PASS) {
    return Response.json({ error: "Invite emails are not set up yet: add SMTP_USER and SMTP_PASS in Vercel (see README)." }, { status: 500 });
  }

  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string").slice(0, MAX_BATCH) : [];
  if (ids.length === 0) return Response.json({ error: "Choose who to invite" }, { status: 400 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: guests, error }, ev] = await Promise.all([
    admin.from("participants").select("id, name, email").in("id", ids),
    admin.from("event").select("name, budget").eq("id", 1).single(),
  ]);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const port = Number(process.env.SMTP_PORT || 465);
  const mailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  // A wrong password would fail every guest the same way: report it once instead.
  try {
    await mailer.verify();
  } catch (e) {
    console.error("invite smtp login failed:", e instanceof Error ? e.message : e);
    mailer.close();
    return Response.json({ error: "Could not log in to Gmail. Check SMTP_USER and SMTP_PASS (an app password) in Vercel." }, { status: 502 });
  }
  const from = { name: process.env.SMTP_FROM_NAME || ev.data?.name || "Gift Hunt", address: SMTP_USER };

  const results: { id: string; email: string; ok: boolean; error?: string }[] = [];
  for (const g of guests ?? []) {
    const mail = inviteEmail({ name: g.name, email: g.email, event: ev.data?.name ?? "Christmas Gift Hunt", site, budget: ev.data?.budget });
    try {
      await mailer.sendMail({ from, to: { name: g.name, address: g.email }, ...mail });
      await admin.from("participants").update({ invited_at: new Date().toISOString(), invite_error: null }).eq("id", g.id);
      results.push({ id: g.id, email: g.email, ok: true });
    } catch (e) {
      const why = reason(e);
      console.error("invite email failed:", g.email, e instanceof Error ? e.message : e);
      await admin.from("participants").update({ invite_error: why }).eq("id", g.id);
      results.push({ id: g.id, email: g.email, ok: false, error: why });
    }
  }
  mailer.close();
  return Response.json({ sent: results.filter((r) => r.ok).length, results });
}
