import { test } from "node:test";
import assert from "node:assert/strict";
import {
  refundEstimate,
  paymentConfiguration,
  commerceData,
} from "../src/lib/commerce-schema.ts";
test("refunds count started lessons, round down under ten won, and do not charge penalties", () => {
  assert.equal(refundEstimate(150000, 0, 30), 150000);
  assert.equal(refundEstimate(150000, 1, 30), 145000);
  assert.equal(refundEstimate(100000, 1, 3), 66660);
  assert.equal(refundEstimate(150000, 30, 30), 0);
  assert.equal(refundEstimate(150000, 0, 0), 150000);
  assert.throws(() => refundEstimate(150000, 1, 0));
  assert.throws(() => refundEstimate(150000, -1, 30));
  assert.throws(() => refundEstimate(150000, NaN, 30));
});
test("payment keys cannot mix live/test environments or widget/window families", () => {
  assert.equal(
    paymentConfiguration({
      TOSS_CLIENT_KEY: "test_ck_fixture",
      TOSS_SECRET_KEY: "test_sk_fixture",
    }).mode,
    "test",
  );
  assert.equal(
    paymentConfiguration({
      TOSS_CLIENT_KEY: "live_ck_fixture",
      TOSS_SECRET_KEY: "live_sk_fixture",
    }).mode,
    "live",
  );
  assert.equal(
    paymentConfiguration({
      NEXT_PUBLIC_TOSS_CLIENT_KEY: "test_ck_fixture",
      TOSS_SECRET_KEY: "test_sk_fixture",
    }).configured,
    true,
  );
  assert.equal(
    paymentConfiguration({
      TOSS_CLIENT_KEY: "test_ck_fixture",
      TOSS_SECRET_KEY: "live_sk_fixture",
    }).configured,
    false,
  );
  assert.equal(
    paymentConfiguration({
      TOSS_CLIENT_KEY: "test_gck_fixture",
      TOSS_SECRET_KEY: "test_sk_fixture",
    }).configured,
    false,
  );
  assert.equal(paymentConfiguration({}).configured, false);
});
test("paid content remains unavailable until its sale flag is explicitly enabled", () => {
  assert.equal(commerceData({}).saleEnabled, false);
  assert.equal(
    commerceData({ plannedLessons: 30, lessonMinutes: 30 }).plannedLessons,
    30,
  );
  assert.equal(
    commerceData({ plannedLessons: -1, saleEnabled: true }).saleEnabled,
    false,
  );
});
