import assert from "node:assert/strict";
import test from "node:test";
import { calculateReferralRewardAmount } from "./referrals";

test("calculates the greater of flat or percentage reward and applies the configured cap", () => {
  assert.equal(calculateReferralRewardAmount("5000", "500", "1", "5000"), "500.00");
  assert.equal(calculateReferralRewardAmount("60000", "500", "1", "5000"), "600.00");
  assert.equal(calculateReferralRewardAmount("1000000", "500", "1", "5000"), "5000.00");
});

test("rejects invalid referral reward amounts and settings", () => {
  assert.throws(() => calculateReferralRewardAmount("0", "500", "1", "5000"));
  assert.throws(() => calculateReferralRewardAmount("5000", "500", "1", "0"));
  assert.throws(() => calculateReferralRewardAmount("5000", "-1", "1", "5000"));
});
