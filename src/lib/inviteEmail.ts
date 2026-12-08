/** The invitation email: a friendly heads-up with a link to the site. No login code, no magic link. */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function inviteEmail({ name, email, event, site, budget }: {
  name: string; email: string; event: string; site: string; budget?: string | null;
}) {
  const first = name.trim().split(/\s+/)[0] || "there";
  const login = `${site.replace(/\/$/, "")}/login`;
  const guide = `${site.replace(/\/$/, "")}/guide`;
  const subject = `🎄 You're invited: ${event}`;

  const text = [
    `Hi ${first},`,
    "",
    `You're invited to ${event}, our Secret Santa treasure hunt!`,
    "",
    "Everyone buys one gift, hides a QR card for their person, and hunts for their own. Names stay secret: you only ever see numbers.",
    budget ? `Gift budget: ${budget}` : "",
    "",
    `Sign in here: ${login}`,
    `Use this email (${email}). The site will send you a short code to sign in. No password needed.`,
    "",
    `How it works: ${guide}`,
    "",
    "See you under the tree!",
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");

  const html = `<!doctype html>
<html><body style="margin:0;background:#0f3d2e;font-family:Arial,Helvetica,sans-serif;color:#1f2a24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f3d2e;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff8ec;border-radius:20px;overflow:hidden">
<tr><td style="background:#c8102e;padding:22px 28px;color:#fff;font-size:14px;letter-spacing:2px;font-weight:bold;text-transform:uppercase">🎄 You're invited</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:28px;line-height:1.2;color:#0f3d2e">${esc(event)}</h1>
<p style="margin:0 0 14px;font-size:16px;line-height:1.5">Hi ${esc(first)}, you're on the guest list for our Secret Santa treasure hunt!</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px">
<tr><td style="padding:4px 0;font-size:15px">🎁 Buy one gift for a secret number</td></tr>
<tr><td style="padding:4px 0;font-size:15px">🔎 Hide their QR card, hunt for your own</td></tr>
<tr><td style="padding:4px 0;font-size:15px">🤫 Names stay secret: only numbers</td></tr>
${budget ? `<tr><td style="padding:4px 0;font-size:15px">💰 Budget: ${esc(budget)}</td></tr>` : ""}
</table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr><td style="background:#c8102e;border-radius:10px">
<a href="${esc(login)}" style="display:inline-block;padding:14px 26px;color:#fff;font-weight:bold;font-size:16px;text-decoration:none">Open the gift hunt</a>
</td></tr></table>
<p style="margin:0 0 6px;font-size:14px;line-height:1.5;color:#3e4a44">Sign in with <b>${esc(email)}</b>. The site will email you a short code. No password needed.</p>
<p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#3e4a44">New to this? <a href="${esc(guide)}" style="color:#c8102e">See how it works</a>.</p>
<p style="margin:0;font-size:16px;color:#0f3d2e"><b>See you under the tree! 🎅</b></p>
</td></tr>
<tr><td style="padding:14px 28px;background:#f3e9d6;font-size:12px;color:#3e4a44">Link not working? Copy this into your browser: ${esc(login)}</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject, text, html };
}
