import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, toCsv } from "../src/lib/csv.ts";

test("csv quotes separators and neutralises formulas", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(csvCell("-1"), "'-1");
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(15000), "15000");
});
test("csv starts with BOM for Excel", () => {
  const out = toCsv(["이름"], [["홍길동"]]);
  assert.ok(out.startsWith("﻿이름\r\n홍길동"));
});
