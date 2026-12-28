import crypto from "crypto";

export function constantTimeStringEqual(expected: string, actual: string): boolean {
  const expectedBytes = Buffer.from(expected, "utf8");
  const actualBytes = Buffer.from(actual, "utf8");
  return expectedBytes.length === actualBytes.length && crypto.timingSafeEqual(expectedBytes, actualBytes);
}

export function verifyHexHmac(secret: string, data: string, signature: string, algorithm: string): boolean {
  if (!/^[a-f\d]+$/i.test(signature)) return false;
  const expected = crypto.createHmac(algorithm, secret).update(data).digest("hex");
  return constantTimeStringEqual(expected.toLowerCase(), signature.toLowerCase());
}

export function verifyFlutterwaveHmac(rawBody: string, secret: string, signature: string): boolean {
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("base64");
  return constantTimeStringEqual(expected, signature);
}
