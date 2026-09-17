import { createHash, timingSafeEqual } from "node:crypto";

export function computeZEventSignature({ appId, rawBody, timestamp, oaSecretKey }) {
  return createHash("sha256").update(`${appId}${rawBody}${timestamp}${oaSecretKey}`, "utf8").digest("hex");
}

export function verifyZEventSignature(input) {
  const expected = Buffer.from(computeZEventSignature(input), "utf8");
  const actual = Buffer.from(String(input.signature || "").trim().toLowerCase(), "utf8");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function createIdempotencyStore(ttlMs, now = () => Date.now()) {
  const seen = new Map();
  return {
    accept(key) {
      const time = now();
      for (const [storedKey, expiry] of seen) if (expiry <= time) seen.delete(storedKey);
      if (seen.has(key)) return false;
      seen.set(key, time + ttlMs);
      return true;
    }
  };
}

export function eventId(rawBody) {
  return createHash("sha256").update(rawBody, "utf8").digest("hex");
}

