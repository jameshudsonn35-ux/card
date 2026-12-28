import Decimal from "decimal.js-light";

const DEPOSIT_AMOUNT_PATTERN = /^\d+(?:\.\d+)?$/;
const MAX_DEPOSIT_INPUT_LENGTH = 32;
const MAX_CURRENCY_DECIMALS = 6;

export type DepositLimits = {
  min: Decimal;
  max: Decimal;
  minText: string;
  maxText: string;
};

export function parseDepositAmount(value: unknown, maxDecimalPlaces = 2): Decimal | null {
  if (
    typeof value !== "string"
    || value.length === 0
    || value.length > MAX_DEPOSIT_INPUT_LENGTH
    || !DEPOSIT_AMOUNT_PATTERN.test(value)
    || !Number.isInteger(maxDecimalPlaces)
    || maxDecimalPlaces < 0
    || maxDecimalPlaces > MAX_CURRENCY_DECIMALS
    || (value.includes(".") && value.split(".")[1].length > maxDecimalPlaces)
  ) {
    return null;
  }

  return new Decimal(value);
}

export function parseDepositLimits(minValue: unknown, maxValue: unknown): DepositLimits | null {
  const min = parseDepositAmount(minValue);
  const max = parseDepositAmount(maxValue);
  if (!min?.gt(0) || !max || !max.gte(min)) return null;

  return {
    min,
    max,
    minText: min.toFixed(2),
    maxText: max.toFixed(2),
  };
}

export function convertDepositLimitsToPaymentCurrency(
  limits: DepositLimits,
  rate: Decimal,
  currencyDecimals: number,
): DepositLimits | null {
  if (
    !rate.gt(0)
    || !Number.isInteger(currencyDecimals)
    || currencyDecimals < 0
    || currencyDecimals > MAX_CURRENCY_DECIMALS
  ) return null;

  const min = limits.min.mul(rate).toDecimalPlaces(currencyDecimals, Decimal.ROUND_CEIL);
  const max = limits.max.mul(rate).toDecimalPlaces(currencyDecimals, Decimal.ROUND_FLOOR);
  const minorScale = 10 ** currencyDecimals;
  const minMinor = min.mul(minorScale);
  const maxMinor = max.mul(minorScale);
  if (
    !min.gt(0)
    || !max.gte(min)
    || !minMinor.isInteger()
    || !maxMinor.isInteger()
    || !Number.isSafeInteger(minMinor.toNumber())
    || !Number.isSafeInteger(maxMinor.toNumber())
  ) return null;

  return {
    min,
    max,
    minText: min.toFixed(currencyDecimals),
    maxText: max.toFixed(currencyDecimals),
  };
}

export function isDepositAmountWithinLimits(
  value: unknown,
  limits: DepositLimits,
  maxDecimalPlaces = 2,
): boolean {
  const amount = parseDepositAmount(value, maxDecimalPlaces);
  return Boolean(amount?.gt(0) && amount.gte(limits.min) && amount.lte(limits.max));
}

export function formatDepositPaymentAmount(
  amount: Decimal,
  currencyDecimals: number,
): { amount: string; minorAmount: string } | null {
  if (
    !amount.gt(0)
    || !Number.isInteger(currencyDecimals)
    || currencyDecimals < 0
    || currencyDecimals > MAX_CURRENCY_DECIMALS
  ) return null;

  const normalizedAmount = amount.toDecimalPlaces(currencyDecimals, Decimal.ROUND_HALF_UP);
  const minorAmount = normalizedAmount.mul(10 ** currencyDecimals);
  if (
    !normalizedAmount.eq(amount)
    || !minorAmount.isInteger()
    || !Number.isSafeInteger(minorAmount.toNumber())
  ) return null;

  return {
    amount: normalizedAmount.toFixed(currencyDecimals),
    minorAmount: minorAmount.toFixed(0),
  };
}

export function calculateDepositPaymentAmount(
  amount: Decimal,
  rate: Decimal,
  currencyDecimals: number,
): { amount: string; minorAmount: string; rate: string } | null {
  if (
    !amount.gt(0)
    || !rate.gt(0)
    || !Number.isInteger(currencyDecimals)
    || currencyDecimals < 0
    || currencyDecimals > 6
  ) return null;

  const paymentAmount = amount.mul(rate).toDecimalPlaces(currencyDecimals, Decimal.ROUND_HALF_UP);
  const formatted = formatDepositPaymentAmount(paymentAmount, currencyDecimals);
  if (!formatted) return null;

  return {
    ...formatted,
    rate: rate.toFixed(12),
  };
}
