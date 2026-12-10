import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

test("ending the event closes check-in UI while preserving completed check-ins", () => {
  const jsx = (type, props) => ({ type, props });
  const { TreeTab } = loadSource("../../src/components/play/TreeTab.tsx", {
    react: { useState() { throw new Error("Unexpected hook in TreeTab"); } },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    "@/lib/format": {}, "@/lib/image": {}, "@/lib/supabase": {},
    "@/components/Festive": { Celebrate: "Celebrate" },
    "@/components/Scanner": { Scanner: "Scanner", codeFromScan: String },
    "./GiftTab": { PrivateCode: "PrivateCode" },
    "./WishTree": { WishTree: "WishTree" },
    "@/components/PhotoViewer": { PhotoViewer: "PhotoViewer" },
    "lucide-react": new Proxy({}, { get: (_, name) => name }),
    "@/components/ui": Object.fromEntries(["Button", "Card", "Eyebrow", "Field", "Icon", "Notice"].map((name) => [name, name])),
  });
  const state = { event: { phase: "hunting" }, me: { number: 2 }, hunter: { found_at: "now", checked_in_at: null } };
  const props = { state, wall: null, async refresh() {}, go() {} };
  assert.equal(TreeTab(props).type.name, "CheckIn");
  state.event.phase = "ended";
  assert.ok(JSON.stringify(TreeTab(props)).includes("Check-in is closed"));
  state.hunter.checked_in_at = "now";
  assert.equal(TreeTab(props).type.name, "Done");
});
