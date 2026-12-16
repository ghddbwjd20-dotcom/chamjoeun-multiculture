import { test } from "node:test";
import assert from "node:assert/strict";
import { emailHtml, emailText } from "../src/lib/mail-template.ts";
const footer = {
  name: "참조은다문화(주)",
  address: "부산",
  phone: "051-000-0000",
  email: "info@example.com",
  site: "https://example.com",
};
test("email html escapes content and keeps an https action", () => {
  const html = emailHtml({
    title: "인증 <b>",
    body: "첫 줄\n<script>x</script>",
    action: {
      label: "인증하기",
      url: "https://example.com/verify?token=a&b=1",
    },
    footer,
  });
  assert.ok(html.includes("인증 &lt;b&gt;"));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes('href="https://example.com/verify?token=a&amp;b=1"'));
  assert.ok(html.includes("051-000-0000"));
});
test("email html refuses non-http action links", () => {
  const html = emailHtml({
    title: "t",
    body: "b",
    action: { label: "x", url: "javascript:alert(1)" },
    footer,
  });
  assert.ok(!html.includes('href="javascript:'));
});
test("email text has the link and footer", () => {
  const text = emailText({
    title: "t",
    body: "b",
    action: { label: "인증하기", url: "https://e.com/v" },
    footer,
  });
  assert.match(text, /인증하기: https:\/\/e\.com\/v/);
  assert.match(text, /참조은다문화/);
});
