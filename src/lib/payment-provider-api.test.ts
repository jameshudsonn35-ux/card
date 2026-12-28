import assert from "node:assert/strict";
import test from "node:test";
import { providerErrorDetails } from "./payment-provider-api";

test("summarizes NOWPayments errors while redacting credentials and personal data", () => {
  assert.equal(
    providerErrorDetails({
      code: 401,
      message: "Invalid \"api_key\":\"private-value\" for payer@example.com at https://provider.test/path \"token\":\"private-token\"",
    }),
    "code=401; message=Invalid api_key=[redacted] for [email] at [url] token=[redacted]",
  );
});

test("omits provider error details when they cannot be safely summarized", () => {
  assert.equal(providerErrorDetails({ message: "  " }), null);
  assert.equal(providerErrorDetails("provider error"), null);
});
