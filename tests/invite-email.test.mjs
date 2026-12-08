import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

const { inviteEmail } = loadSource("../../src/lib/inviteEmail.ts", {});

test("the invite links to the login page and carries no code or magic link", () => {
  const m = inviteEmail({ name: "Alex Tan", email: "alex@example.com", event: "Techcasys Christmas Hunt", site: "https://find-your-gift.vercel.app/", budget: "Around RM30" });
  assert.match(m.subject, /You're invited: Techcasys Christmas Hunt/);
  for (const body of [m.text, m.html]) {
    assert.ok(body.includes("https://find-your-gift.vercel.app/login"));
    assert.ok(body.includes("https://find-your-gift.vercel.app/guide"));
    assert.ok(body.includes("alex@example.com"));
    assert.ok(body.includes("Around RM30"));
    assert.ok(!/token|access_token|confirmation|\b\d{6}\b/i.test(body), "no code or sign-in token");
  }
  assert.ok(m.text.startsWith("Hi Alex,"));
});

test("names are escaped in the HTML", () => {
  const m = inviteEmail({ name: "<b>Eve</b>", email: "e@example.com", event: "A & B", site: "https://x.test" });
  assert.ok(!m.html.includes("<b>Eve</b>"));
  assert.ok(m.html.includes("&lt;b&gt;Eve&lt;/b&gt;") && m.html.includes("A &amp; B"));
});
