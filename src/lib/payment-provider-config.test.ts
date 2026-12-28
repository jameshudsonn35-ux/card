import assert from "node:assert/strict";
import test from "node:test";
import { hasPublicNowPaymentsWebhookUrl } from "./payment-provider-config";

test("requires an HTTPS hostname for NOWPayments webhooks", () => {
  assert.equal(hasPublicNowPaymentsWebhookUrl("https://cardnova.example"), true);
  assert.equal(hasPublicNowPaymentsWebhookUrl("http://cardnova.example"), false);
  assert.equal(hasPublicNowPaymentsWebhookUrl("http://localhost:3000"), false);
  assert.equal(hasPublicNowPaymentsWebhookUrl("https://dev.localhost"), false);
  assert.equal(hasPublicNowPaymentsWebhookUrl("https://192.168.1.15"), false);
});

test("rejects NOWPayments webhook URLs with paths, credentials, or query strings", () => {
  assert.equal(hasPublicNowPaymentsWebhookUrl("https://cardnova.example/app"), false);
  assert.equal(hasPublicNowPaymentsWebhookUrl("https://user@cardnova.example"), false);
  assert.equal(hasPublicNowPaymentsWebhookUrl("https://cardnova.example?next=/"), false);
});
