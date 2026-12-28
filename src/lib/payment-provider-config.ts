import { asc, eq } from "drizzle-orm";
import { isIP } from "node:net";
import { db } from "@/db";
import { countries, currencies, exchangeRates } from "@/db/schema";
import { getSetting, getSettingsGroup } from "@/lib/quotes";
import { parseDepositLimits } from "@/lib/deposit-validation";
import { Decimal, dec } from "@/lib/core";
import {
  PAYMENT_PROVIDER_DEFINITIONS,
  type PaymentMethodOption,
  type PaymentProvider,
} from "@/lib/payment-provider-types";

export async function getPaymentProviderConfig(provider: PaymentProvider) {
  const settings = await getSettingsGroup("payments");
  const [globalMin, globalMax] = provider === "paystack"
    ? await Promise.all([
      getSetting("min_deposit", "1000"),
      getSetting("max_deposit", "5000000"),
    ])
    : ["", ""];
  return providerConfigFromSettings(provider, settings, globalMin, globalMax);
}

function providerConfigFromSettings(
  provider: PaymentProvider,
  settings: Record<string, string>,
  globalMin: string,
  globalMax: string,
) {
  const legacyProvider = settings.payment_provider_active ?? "manual";
  const prefix = `payment_${provider}`;
  const status = settings[`${prefix}_status`];
  const active = status === undefined
    ? provider === "paystack"
      ? legacyProvider === "paystack"
      : hasPaymentProviderCredentials(provider)
    : status === "active";
  const definition = PAYMENT_PROVIDER_DEFINITIONS.find((item) => item.id === provider)!;
  const minAmount = settings[`${prefix}_min_amount`]
    ?? (provider === "paystack" ? globalMin || definition.defaultMinAmount : definition.defaultMinAmount);
  const maxAmount = settings[`${prefix}_max_amount`]
    ?? (provider === "paystack" ? globalMax || definition.defaultMaxAmount : definition.defaultMaxAmount);
  const currenciesValue = settings[`${prefix}_currencies`] ?? definition.defaultCurrencies.join(",");
  const limits = parseDepositLimits(minAmount, maxAmount);
  const allowedCurrencies = parseAllowedCurrencies(currenciesValue);
  return { provider, active, limits, allowedCurrencies };
}

function parseAllowedCurrencies(value: string): string[] {
  if (value.length > 160) return [];
  const codes = value.split(",").map((code) => code.trim().toUpperCase());
  if (codes.length === 0 || codes.length > 20 || codes.some((code) => !/^[A-Z]{3}$/.test(code))) {
    return [];
  }
  return [...new Set(codes)];
}

function hasPublicAppUrl(): boolean {
  const raw = process.env.APP_URL?.trim();
  if (!raw) return false;
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return false;
    return url.protocol === "https:" || process.env.NODE_ENV !== "production" && url.protocol === "http:";
  } catch {
    return false;
  }
}

export function hasPublicNowPaymentsWebhookUrl(value = process.env.APP_URL): boolean {
  if (!value) return false;
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    return url.protocol === "https:"
      && !url.username
      && !url.password
      && !url.search
      && !url.hash
      && url.pathname === "/"
      && isIP(hostname) === 0
      && hostname !== "localhost"
      && !hostname.endsWith(".localhost")
      && !hostname.endsWith(".local");
  } catch {
    return false;
  }
}

function hasValidProviderApiUrl(value: string | undefined, hosts: string[]): boolean {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && hosts.includes(url.hostname) && url.pathname === "/";
  } catch {
    return false;
  }
}

export function hasPaymentProviderCredentials(provider: PaymentProvider): boolean {
  switch (provider) {
    case "paystack":
      return Boolean(process.env.PAYSTACK_SECRET_KEY && hasPublicAppUrl());
    case "nowpayments":
      return Boolean(
        process.env.NOWPAYMENTS_API_KEY
        && process.env.NOWPAYMENTS_IPN_SECRET
        && hasPublicAppUrl()
        && hasValidProviderApiUrl(process.env.NOWPAYMENTS_API_BASE_URL, [
          "api.nowpayments.io",
          "api-sandbox.nowpayments.io",
        ]),
      );
    case "flutterwave":
      return Boolean(
        process.env.FLW_SECRET_KEY
        && process.env.FLW_WEBHOOK_SECRET_HASH
        && hasPublicAppUrl(),
      );
    case "monnify":
      return Boolean(
        process.env.MONNIFY_API_KEY
        && process.env.MONNIFY_SECRET_KEY
        && process.env.MONNIFY_CONTRACT_CODE
        && hasPublicAppUrl()
        && hasValidProviderApiUrl(process.env.MONNIFY_API_BASE_URL, [
          "api.monnify.com",
          "sandbox.monnify.com",
        ]),
      );
  }
}

export async function getAvailablePaymentMethods(walletCurrency: string): Promise<PaymentMethodOption[]> {
  const [settings, globalMin, globalMax, currencyRows, countryRows, exchangeRows] = await Promise.all([
    getSettingsGroup("payments"),
    getSetting("min_deposit", "1000"),
    getSetting("max_deposit", "5000000"),
    db.select({ code: currencies.code, name: currencies.name, decimals: currencies.decimals })
      .from(currencies).where(eq(currencies.active, true)),
    db.select({ code: countries.defaultCurrency, iso2: countries.iso2 })
      .from(countries).where(eq(countries.active, true)).orderBy(asc(countries.sortOrder)),
    db.select({ code: exchangeRates.targetCurrency, rate: exchangeRates.rate })
      .from(exchangeRates).where(eq(exchangeRates.baseCurrency, "USD")),
  ]);
  const activeCurrencies = new Map(currencyRows.map((currency) => [currency.code, currency]));
  const walletCurrencyInfo = activeCurrencies.get(walletCurrency);
  if (
    !walletCurrencyInfo
    || !Number.isInteger(walletCurrencyInfo.decimals)
    || walletCurrencyInfo.decimals < 0
    || walletCurrencyInfo.decimals > 2
  ) return [];
  const currencyCountries = new Map<string, string>();
  for (const country of countryRows) {
    if (!currencyCountries.has(country.code)) currencyCountries.set(country.code, country.iso2);
  }
  const rates = new Map(exchangeRows.map((row) => [row.code, dec(row.rate)]));
  const walletRate = walletCurrency === "USD" ? new Decimal(1) : rates.get(walletCurrency);
  const methods: PaymentMethodOption[] = [];

  for (const definition of PAYMENT_PROVIDER_DEFINITIONS) {
    const config = providerConfigFromSettings(definition.id, settings, globalMin, globalMax);
    if (!config.active || !config.limits || !config.allowedCurrencies.length) continue;
    if (!hasPaymentProviderCredentials(definition.id)) continue;

    const currencyOptions = config.allowedCurrencies.map((code) => {
      const currency = activeCurrencies.get(code);
      const targetRate = code === "USD" ? new Decimal(1) : rates.get(code);
      if (
        !currency
        || !Number.isInteger(currency.decimals)
        || currency.decimals < 0
        || currency.decimals > 6
      ) {
        return null;
      }
      const currencyOption = {
        code,
        name: currency.name,
        countryIso2: currencyCountries.get(code) ?? null,
        decimals: currency.decimals,
      };
      if (walletCurrency === code) return { ...currencyOption, rate: "1.000000000000" };
      if (!walletRate || !targetRate) return null;
      const rate = targetRate.div(walletRate);
      if (!rate.gt(0)) return null;
      return { ...currencyOption, rate: rate.toFixed(12) };
    });
    const availableCurrencies = currencyOptions.filter((currency) => currency !== null);
    if (!availableCurrencies.length) continue;

    methods.push({
      provider: definition.id,
      name: definition.name,
      logo: definition.logo,
      minAmount: config.limits.minText,
      maxAmount: config.limits.maxText,
      walletDecimals: walletCurrencyInfo.decimals,
      currencies: availableCurrencies,
    });
  }

  return methods;
}

export function getPaymentSettingsFormDefaults(
  legacyProvider: string,
  globalMin = "1000",
  globalMax = "5000000",
): { key: string; value: string; group: string }[] {
  return PAYMENT_PROVIDER_DEFINITIONS.flatMap((provider) => {
    const prefix = `payment_${provider.id}`;
    return [
      {
        key: `${prefix}_status`,
        value: provider.id === "paystack"
          ? legacyProvider === "paystack" ? "active" : "inactive"
          : hasPaymentProviderCredentials(provider.id) ? "active" : "inactive",
        group: "payments",
      },
      {
        key: `${prefix}_min_amount`,
        value: provider.id === "paystack" ? globalMin : provider.defaultMinAmount,
        group: "payments",
      },
      {
        key: `${prefix}_max_amount`,
        value: provider.id === "paystack" ? globalMax : provider.defaultMaxAmount,
        group: "payments",
      },
      {
        key: `${prefix}_currencies`,
        value: provider.defaultCurrencies.join(","),
        group: "payments",
      },
    ];
  });
}
