import { test } from "node:test";
import assert from "node:assert/strict";
import {
  brandSchema,
  defaultBrand,
  formatNavigation,
  mergeBrand,
  parseLinks,
  parseNavigation,
} from "../src/lib/brand-schema.ts";

test("navigation text round-trips", () => {
  const text = formatNavigation(defaultBrand.navigation);
  assert.deepEqual(parseNavigation(text), defaultBrand.navigation);
});
test("links parse label and href", () => {
  assert.deepEqual(parseLinks("문의 | /contact\n\n전화 | tel:051-558-5629"), [
    ["문의", "/contact"],
    ["전화", "tel:051-558-5629"],
  ]);
});
test("unsafe links and media paths are rejected", () => {
  assert.equal(
    brandSchema.safeParse({
      ...defaultBrand,
      mainLinks: [["x", "javascript:alert(1)"]],
    }).success,
    false,
  );
  assert.equal(
    brandSchema.safeParse({
      ...defaultBrand,
      logo: "https://evil.example/a.png",
    }).success,
    false,
  );
  assert.equal(
    brandSchema.safeParse({ ...defaultBrand, heroVideo: "/media/../x.mp4" })
      .success,
    false,
  );
});
test("stored values merge over defaults and bad data falls back", () => {
  assert.equal(mergeBrand({ tagline: "새 문구" }).tagline, "새 문구");
  assert.equal(mergeBrand({ logo: "javascript:1" }).logo, defaultBrand.logo);
  assert.equal(mergeBrand(null), defaultBrand);
});
