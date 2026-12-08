/** A plain email address: ASCII only, so a stray "，" or name can't sneak into it. */
export const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;

export type ParsedGuest = { name: string; email: string; state: "new" | "existing" | "duplicate" };

/**
 * One guest per line, "Name, email" in any order. Commas (English or Chinese), semicolons,
 * tabs, "、" or "|" all work as separators. Lines without an email are ignored.
 */
export function parseGuests(text: string, existingEmails: Iterable<string>): ParsedGuest[] {
  const existing = new Set([...existingEmails].map((e) => e.toLowerCase()));
  const seen = new Set<string>();
  const out: ParsedGuest[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(EMAIL_RE);
    if (!m) continue;
    const email = m[0].toLowerCase();
    const name = line.replace(m[0], " ").replace(/[,，;；\t、|<>()]+/g, " ").replace(/\s+/g, " ").trim() || email.split("@")[0];
    const state = existing.has(email) ? "existing" : seen.has(email) ? "duplicate" : "new";
    seen.add(email);
    out.push({ name, email, state });
  }
  return out;
}
