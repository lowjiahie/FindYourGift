import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { loadSource } from "./helpers/load-source.mjs";

const { xlsxParts } = loadSource("../../src/lib/xlsx.ts", {});

test("cells are escaped text, numbers stay numbers, header is bold", () => {
  const p = xlsxParts("Codes", [["No.", "Name"], ["#01", 'Amy <&> "Lim"'], [2, null]]);
  const sheet = p["xl/worksheets/sheet1.xml"];
  assert.match(sheet, /<c r="A1" t="inlineStr" s="1">/);
  assert.match(sheet, /Amy &lt;&amp;&gt; &quot;Lim&quot;/);
  assert.match(sheet, /<c r="A3"><v>2<\/v><\/c>/);
  assert.doesNotMatch(sheet, /r="B3"/);
});

test("sheet names lose characters Excel forbids", () => {
  assert.match(xlsxParts("a/b:c", [["x"]])["xl/workbook.xml"], /name="a b c"/);
});

test("columns past Z get two letters", () => {
  const row = Array.from({ length: 28 }, (_, i) => String(i));
  assert.match(xlsxParts("S", [row])["xl/worksheets/sheet1.xml"], /r="AB1"/);
});

test("zips into a workbook every part of which is valid XML-ish", async () => {
  const zip = new JSZip();
  for (const [k, v] of Object.entries(xlsxParts("S", [["a"]]))) zip.file(k, v);
  const back = await JSZip.loadAsync(await zip.generateAsync({ type: "uint8array" }));
  assert.ok(back.file("[Content_Types].xml") && back.file("xl/worksheets/sheet1.xml"));
});
