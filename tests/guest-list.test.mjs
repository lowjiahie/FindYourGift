import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

const { parseGuests } = loadSource("../../src/lib/guestList.ts", {});
const plain = (x) => JSON.parse(JSON.stringify(x));

test("separators split name and email", () => {
  const out = plain(parseGuests("Amy Lim; amy@x.com\nBen\tben@x.com\ncarl@x.com | Carl Ng\nDee, dee@x.com", []));
  assert.deepEqual(out.map((g) => [g.name, g.email]), [
    ["Amy Lim", "amy@x.com"], ["Ben", "ben@x.com"], ["Carl Ng", "carl@x.com"], ["Dee", "dee@x.com"],
  ]);
});

test("Chinese symbols and missing emails are errors that say what's wrong", () => {
  const out = plain(parseGuests("jiahie，jh.low@techcasys.com\nAmy, amy＠x.com\njust a name\nOk, ok@x.com", []));
  assert.deepEqual(out.map((g) => [g.line, g.state]), [[1, "error"], [2, "error"], [3, "error"], [4, "new"]]);
  assert.match(out[0].problem, /Chinese symbol "，"/);
  assert.match(out[1].problem, /"＠"/);
  assert.match(out[2].problem, /No valid email/);
});

test("emails already on the list or repeated are marked, never new", () => {
  const out = plain(parseGuests("JH, JH.Low@techcasys.com\nNew One, new@x.com\nAgain, new@x.com", ["jh.low@techcasys.com"]));
  assert.deepEqual(out.map((g) => g.state), ["existing", "new", "duplicate"]);
});

test("blank lines are ignored", () => {
  assert.equal(parseGuests("\n\n   ", []).length, 0);
});
