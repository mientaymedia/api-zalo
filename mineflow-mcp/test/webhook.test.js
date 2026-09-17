import test from "node:test";
import assert from "node:assert/strict";
import { computeZEventSignature, createIdempotencyStore, verifyZEventSignature } from "../src/webhook.js";

test("signature follows documented sha256 concatenation", () => {
  const input = { appId: "1", rawBody: '{"timestamp":"2"}', timestamp: "2", oaSecretKey: "key" };
  const signature = computeZEventSignature(input);
  assert.equal(signature.length, 64);
  assert.equal(verifyZEventSignature({ ...input, signature }), true);
  assert.equal(verifyZEventSignature({ ...input, signature: "0".repeat(64) }), false);
});

test("idempotency store rejects duplicates until expiry", () => {
  let now = 100;
  const store = createIdempotencyStore(10, () => now);
  assert.equal(store.accept("event"), true);
  assert.equal(store.accept("event"), false);
  now = 111;
  assert.equal(store.accept("event"), true);
});

