export const PAYMENT_PROVIDER_DEFINITIONS = [
  {
    id: "paystack",
    name: "Paystack",
    logo: "/payments/paystack.svg",
    defaultMinAmount: "1000",
    defaultMaxAmount: "5000000",
    defaultCurrencies: ["NGN"],
  },
  {
    id: "nowpayments",
    name: "NOWPayments",
    logo: "/payments/nowpayments.svg",
    defaultMinAmount: "1000",
    defaultMaxAmount: "5000000",
    defaultCurrencies: ["USD", "EUR", "GBP"],
  },
  {
    id: "flutterwave",
    name: "Flutterwave",
    logo: "/payments/flutterwave.svg",
    defaultMinAmount: "1000",
    defaultMaxAmount: "5000000",
    defaultCurrencies: ["NGN", "GHS", "KES", "ZAR"],
  },
  {
    id: "monnify",
    name: "Monnify",
    logo: "/payments/monnify.svg",
    defaultMinAmount: "1000",
    defaultMaxAmount: "5000000",
    defaultCurrencies: ["NGN"],
  },
] as const;

export type PaymentProvider = typeof PAYMENT_PROVIDER_DEFINITIONS[number]["id"];

export type PaymentCurrencyOption = {
  code: string;
  name: string;
  countryIso2: string | null;
  decimals: number;
  rate: string;
};

export type PaymentMethodOption = {
  provider: PaymentProvider;
  name: string;
  logo: string;
  minAmount: string;
  maxAmount: string;
  walletDecimals: number;
  currencies: PaymentCurrencyOption[];
};

export function isPaymentProvider(value: unknown): value is PaymentProvider {
  return typeof value === "string"
    && PAYMENT_PROVIDER_DEFINITIONS.some((provider) => provider.id === value);
}
