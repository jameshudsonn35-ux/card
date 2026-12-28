import Decimal from "decimal.js-light";

export function calculateReferralRewardAmount(
  qualifyingAmount: string,
  flatReward: string,
  rewardPercent: string,
  rewardCap: string,
): string {
  const qualifying = new Decimal(qualifyingAmount);
  const flat = new Decimal(flatReward);
  const percent = new Decimal(rewardPercent);
  const cap = new Decimal(rewardCap);

  if (
    !Number.isFinite(qualifying.toNumber())
    || !Number.isFinite(flat.toNumber())
    || !Number.isFinite(percent.toNumber())
    || !Number.isFinite(cap.toNumber())
    || !qualifying.gt(0)
    || flat.lt(0)
    || percent.lt(0)
    || (flat.isZero() && percent.isZero())
    || !cap.gt(0)
  ) {
    throw new Error("Referral reward settings or qualifying amount are invalid.");
  }

  const percentageReward = qualifying.mul(percent).div(100);
  const reward = flat.gt(percentageReward) ? flat : percentageReward;
  return (reward.gt(cap) ? cap : reward)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toFixed(2);
}
