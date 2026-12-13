import { test } from "node:test";
import assert from "node:assert/strict";
import {
  editorConfigSchema,
  emptyEditorConfig,
  elementEditSchema,
  safeImage,
  safeLink,
  editablePath,
} from "../src/lib/site-editor-schema.ts";

test("site editor accepts bounded typography and responsive layouts", () => {
  const config = emptyEditorConfig();
  config.pages["/"] = {
    elements: {
      "page:root/section0/t1": {
        text: "새로운 안내 <script>문자도 텍스트로 표시</script>",
        style: { fontSize: 36, color: "#173e63", columns: 3 },
        mobile: { fontSize: 22, columns: 1 },
      },
    },
    blocks: [],
  };
  assert.equal(editorConfigSchema.safeParse(config).success, true);
});
test("site editor rejects executable links, CSS injection and arbitrary selectors", () => {
  for (const href of [
    "javascript:alert(1)",
    "data:text/html,x",
    "//evil.test",
    "/\\evil.test",
    "https://example.test/\nhi",
  ])
    assert.equal(safeLink(href), false, href);
  for (const src of [
    "https://tracker.test/pixel",
    "data:image/svg+xml,x",
    "/api/lessons/secret",
    "//evil.test/image",
  ])
    assert.equal(safeImage(src), false, src);
  for (const style of [
    { position: "fixed" },
    { color: "red;display:none" },
    { fontSize: 400 },
    { columns: 99 },
  ])
    assert.equal(elementEditSchema.safeParse({ style }).success, false);
  const config = emptyEditorConfig();
  config.pages["/"] = { elements: { "body *": {} }, blocks: [] };
  assert.equal(editorConfigSchema.safeParse(config).success, false);
});
test("only public editorial pages can be overridden", () => {
  for (const page of [
    "/admin",
    "/login",
    "/payment-result",
    "/classroom",
    "/learn/paid-course",
    "/api/site-media",
  ]) {
    assert.equal(editablePath(page), false);
    assert.equal(
      editorConfigSchema.safeParse({
        ...emptyEditorConfig(),
        pages: { [page]: { elements: {}, blocks: [] } },
      }).success,
      false,
    );
  }
  assert.equal(safeLink("/preview/korean-culture"), true);
  assert.equal(safeLink("https://www.socinet.go.kr/"), true);
  assert.equal(safeImage("/images/logo.png"), true);
});
test("custom sections are bounded and do not accept HTML or custom CSS fields", () => {
  const section = {
    id: "d0d40fbd-28bc-458c-835f-c229fe018405",
    title: "안내",
    body: "본문",
    image: "",
    alt: "",
    link: "/contact",
    linkText: "문의하기",
    layout: "image-left",
    background: "#ffffff",
    color: "#192c43",
    hidden: false,
  };
  const config = {
    ...emptyEditorConfig(),
    pages: { "/": { elements: {}, blocks: [section] } },
  };
  assert.equal(editorConfigSchema.safeParse(config).success, true);
  assert.equal(
    editorConfigSchema.safeParse({
      ...config,
      pages: {
        "/": { elements: {}, blocks: [{ ...section, html: "<iframe>" }] },
      },
    }).success,
    false,
  );
  assert.equal(
    editorConfigSchema.safeParse({
      ...config,
      pages: { "/": { elements: {}, blocks: Array(31).fill(section) } },
    }).success,
    false,
  );
});
