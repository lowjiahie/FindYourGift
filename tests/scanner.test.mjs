import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

test("scanned QR links and bare codes both give the code", () => {
  const { codeFromScan } = loadSource("../../src/components/Scanner.tsx", {
    react: {}, "react/jsx-runtime": {}, jsqr: () => null,
  }, { URL });
  assert.equal(codeFromScan("https://find-your-gift.vercel.app/play?tab=gift&t=HOLLY-123", "t"), "HOLLY-123");
  assert.equal(codeFromScan("https://x.test/play?tab=tree&c=ab12cd34", "c"), "AB12CD34");
  assert.equal(codeFromScan("  snow-630 ", "t"), "SNOW-630");
  assert.equal(codeFromScan("https://x.test/play?tab=tree&c=AB12CD34", "t"), "", "a tree QR is not a card");
});
