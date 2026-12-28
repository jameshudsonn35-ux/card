import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  constantTimeStringEqual,
  verifyFlutterwaveHmac,
  verifyHexHmac,
} from "./payment-signatures";

test("validates provider webhook HMACs and rejects altered signatures", () => {
  const secret = "test-webhook-secret";
  const payload = '{"event":"charge.completed"}';
  const paystackSignature = createHmac("sha512", secret).update(payload).digest("hex");
  const flutterwaveSignature = createHmac("sha256", secret).update(payload).digest("base64");

  assert.equal(verifyHexHmac(secret, payload, paystackSignature, "sha512"), true);
  assert.equal(verifyHexHmac(secret, payload, `${paystackSignature}00`, "sha512"), false);
  assert.equal(verifyFlutterwaveHmac(payload, secret, flutterwaveSignature), true);
  assert.equal(verifyFlutterwaveHmac(payload, secret, `${flutterwaveSignature}x`), false);
  assert.equal(constantTimeStringEqual(secret, "not-the-secret"), false);
});
