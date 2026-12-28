import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateDepositPaymentAmount,
  convertDepositLimitsToPaymentCurrency,
  formatDepositPaymentAmount,
  isDepositAmountWithinLimits,
  parseDepositAmount,
  parseDepositLimits,
} from "./deposit-validation";
import Decimal from "decimal.js-light";

const limits = parseDepositLimits("1000", "5000000");

test("accepts only positive amounts within the configured inclusive limits", () => {
  assert.ok(limits);
  assert.equal(isDepositAmountWithinLimits("1000", limits), true);
  assert.equal(isDepositAmountWithinLimits("5000000.00", limits), true);
  assert.equal(isDepositAmountWithinLimits("999.99", limits), false);
  assert.equal(isDepositAmountWithinLimits("5000000.01", limits), false);
  assert.equal(isDepositAmountWithinLimits("-0", limits), false);
});

test("rejects signed, imprecise, oversized, and SQL-shaped amount inputs", () => {
  assert.ok(limits);
  for (const value of ["+1", "1e3", "1.001", "1000; DROP TABLE deposits; --", "1".repeat(33)]) {
    assert.equal(isDepositAmountWithinLimits(value, limits), false, value);
  }
  assert.equal(parseDepositAmount(1000), null);
});

test("rejects invalid or inverted deposit limits", () => {
  assert.equal(parseDepositLimits("0", "5000000"), null);
  assert.equal(parseDepositLimits("1000", "999"), null);
  assert.equal(parseDepositLimits("1000; DROP TABLE deposits; --", "5000000"), null);
});

test("converts wallet deposit limits into selected payment currency without rounding them outwards", () => {
  assert.ok(limits);
  const paymentLimits = convertDepositLimitsToPaymentCurrency(
    limits,
    new Decimal("0.001234567"),
    2,
  );
  assert.ok(paymentLimits);
  assert.equal(paymentLimits.minText, "1.24");
  assert.equal(paymentLimits.maxText, "6172.83");
  const minimumWalletAmount = paymentLimits.min.div("0.001234567")
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const maximumWalletAmount = paymentLimits.max.div("0.001234567")
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  assert.ok(minimumWalletAmount.gte(limits.min));
  assert.ok(maximumWalletAmount.lte(limits.max));
  assert.equal(isDepositAmountWithinLimits("1.24", paymentLimits), true);
  assert.equal(isDepositAmountWithinLimits("1.23", paymentLimits), false);
  assert.equal(isDepositAmountWithinLimits("6172.84", paymentLimits), false);
});

test("parses and formats payment amounts using the selected currency precision", () => {
  assert.equal(parseDepositAmount("1.005"), null);
  assert.equal(parseDepositAmount("1.005", 3)?.toString(), "1.005");
  assert.deepEqual(
    formatDepositPaymentAmount(new Decimal("1.005"), 3),
    { amount: "1.005", minorAmount: "1005" },
  );
  assert.equal(parseDepositAmount("1.5", 0), null);
});

test("quotes provider amounts using currency precision and safe minor units", () => {
  assert.deepEqual(
    calculateDepositPaymentAmount(new Decimal("10"), new Decimal("1.23456"), 2),
    { amount: "12.35", minorAmount: "1235", rate: "1.234560000000" },
  );
  assert.equal(
    calculateDepositPaymentAmount(new Decimal("1.005"), new Decimal("1"), 2)?.amount,
    "1.01",
  );
  assert.equal(
    calculateDepositPaymentAmount(new Decimal("99999999999999999"), new Decimal("100"), 2),
    null,
  );
  assert.equal(calculateDepositPaymentAmount(new Decimal("1"), new Decimal("1"), 7), null);
});
