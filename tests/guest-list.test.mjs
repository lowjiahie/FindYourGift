import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

const { parseGuests } = loadSource("../../src/lib/guestList.ts", {});
const plain = (x) => JSON.parse(JSON.stringify(x));

test("Chinese commas and other separators split name and email", () => {
  const out = plain(parseGuests("jiahie，jh.low@techcasys.com\nAmy Lim; amy@x.com\nBen\tben@x.com\ncarl@x.com、Carl Ng", []));
  assert.deepEqual(out.map((g) => [g.name, g.email]), [
    ["jiahie", "jh.low@techcasys.com"], ["Amy Lim", "amy@x.com"], ["Ben", "ben@x.com"], ["Carl Ng", "carl@x.com"],
  ]);
});

test("emails already on the list or repeated are marked, never new", () => {
  const out = plain(parseGuests("JH, JH.Low@techcasys.com\nNew One, new@x.com\nAgain, new@x.com", ["jh.low@techcasys.com"]));
  assert.deepEqual(out.map((g) => g.state), ["existing", "new", "duplicate"]);
});

test("lines without an email are ignored", () => {
  assert.equal(parseGuests("just a name\n\n   ", []).length, 0);
});
