import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName, PDFRawStream, PDFDict } from "pdf-lib";
import { certificatePdf } from "../src/lib/pdf.ts";

test("certificates embed the whole font so no Korean letter is missing", async () => {
  const at = "2026-01-01T00:00:00.000Z";
  const bytes = await certificatePdf({
    name: "홍길동",
    courseTitle: "한국 문화 읽기",
    issuer: "참조은다문화 주식회사",
    title: "수료증",
    footer: "교육과정을 성실히 이수하였으므로 이 증서를 수여합니다.",
    completedAt: at,
    enrolledAt: at,
    expiresAt: at,
    issuedAt: at,
    number: "TEST",
    version: 1,
    preview: false,
  });
  const pdf = await PDFDocument.load(bytes);
  const fonts = pdf.context
    .enumerateIndirectObjects()
    .map(([, object]) => object)
    .filter(
      (object) =>
        object instanceof PDFDict &&
        object.get(PDFName.of("Type")) === PDFName.of("FontDescriptor"),
    ) as PDFDict[];
  assert.equal(fonts.length, 1);
  const file =
    fonts[0].lookup(PDFName.of("FontFile2")) ??
    fonts[0].lookup(PDFName.of("FontFile3"));
  assert.ok(file instanceof PDFRawStream);
  assert.ok(file.getContentsSize() > 500_000);
});
