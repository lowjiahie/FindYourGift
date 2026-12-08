/** A plain email address: ASCII only, so a stray "，" or name can't sneak into it. */
export const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;

export type ParsedGuest = {
  name: string;
  email: string;
  state: "new" | "existing" | "duplicate" | "error";
  /** For "error": what's wrong with the line, in plain words. */
  problem?: string;
  line: number;
};

/** Full-width / Chinese punctuation that often sneaks in when typing with a Chinese keyboard. */
const CJK_PUNCT = /[，；、：＠。（）【】「」《》！？　]/g;

/**
 * One guest per line, "Name, email" in any order, separated by English commas, semicolons,
 * tabs or "|". A line with Chinese punctuation or without a valid email comes back as an
 * error (never added) so the host can fix it.
 */
export function parseGuests(text: string, existingEmails: Iterable<string>): ParsedGuest[] {
  const existing = new Set([...existingEmails].map((e) => e.toLowerCase()));
  const seen = new Set<string>();
  const out: ParsedGuest[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const cjk = [...new Set(line.match(CJK_PUNCT) ?? [])];
    const m = line.match(EMAIL_RE);
    if (cjk.length) {
      out.push({
        name: line, email: m?.[0].toLowerCase() ?? "", state: "error", line: i + 1,
        problem: `Chinese symbol ${cjk.map((c) => `"${c}"`).join(" ")}: use an English comma "," instead`,
      });
      return;
    }
    if (!m) {
      out.push({ name: line, email: "", state: "error", line: i + 1, problem: "No valid email found" });
      return;
    }
    const email = m[0].toLowerCase();
    const name = line.replace(m[0], " ").replace(/[,;\t|<>()]+/g, " ").replace(/\s+/g, " ").trim() || email.split("@")[0];
    const state = existing.has(email) ? "existing" : seen.has(email) ? "duplicate" : "new";
    seen.add(email);
    out.push({ name, email, state, line: i + 1 });
  });
  return out;
}
