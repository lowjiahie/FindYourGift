import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

const { playerChecklist, hostChecklist } = loadSource("../../src/lib/checklist.ts", {
  "./format": { num: (n) => (n == null ? "–" : `#${String(n).padStart(2, "0")}`) },
});
const santa = { recipient_number: 3, private_code: "K7Q2M", tasks: ["bought"], note: "riddle", hint2: "h2", hint3: null, hidden_at: null };
const keys = (steps) => JSON.parse(JSON.stringify(steps.filter((s) => !s.done).map((s) => s.key)));

test("before the hunt: the Santa job, with what the app knows and what was ticked", () => {
  const { santa: s, hunter } = playerChecklist({ event: { phase: "hiding" }, me: { wish: null }, santa, hunter: { found_at: null } });
  assert.equal(hunter.length, 0);
  assert.deepEqual(keys(s), ["wish", "labeled", "printed", "clues", "hidden", "at_tree"]);
  assert.ok(s.find((x) => x.key === "labeled").label.includes("K7Q2M"), "shows the private code to write down");
  assert.equal(s.find((x) => x.key === "wish").target, "wish", "Go jumps straight to the wish box");
  assert.match(s.find((x) => x.key === "printed").label, /Collect the public QR code marked #03 and a sticker from the host/);
});

test("during the hunt the wish is gone and the hunt steps appear", () => {
  const { santa: s, hunter } = playerChecklist({
    event: { phase: "hunting" }, me: { wish: "socks" },
    santa: { ...santa, tasks: ["bought", "labeled", "printed", "at_tree"], hint3: "h3", hidden_at: "x" },
    hunter: { found_at: "x", checked_in_at: null, thanks: null },
  });
  assert.deepEqual(keys(s), []);
  assert.deepEqual(keys(hunter), ["claimed", "thanks"]);
  assert.equal(hunter.find((x) => x.key === "thanks").optional, true);
});

test("nothing before the draw", () => {
  assert.equal(JSON.stringify(playerChecklist({ event: { phase: "setup" }, santa: null })), JSON.stringify({ santa: [], hunter: [] }));
});

test("host sees the same steps per Santa", () => {
  const steps = hostChecklist({ tasks: ["at_tree"], has_wish: true, clues: "draft" });
  assert.deepEqual(keys(steps), ["bought", "labeled", "printed", "clues", "hidden"]);
});
