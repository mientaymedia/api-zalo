import test from "node:test";
import assert from "node:assert/strict";
import { ZaloClient, ZaloApiError } from "../src/zalo-client.js";

const config = { appId: "app", appSecret: "secret", accessToken: "token", refreshToken: "refresh", timeoutMs: 100, maxRetries: 1 };

test("OA info uses documented endpoint and access_token header", async () => {
  let captured;
  const fetchImpl = async (url, init) => { captured = { url, init }; return new Response('{"error":0,"data":{"name":"MineFlow"}}'); };
  const value = await new ZaloClient(config, fetchImpl).getOaInfo();
  assert.equal(captured.url, "https://openapi.zalo.me/v2.0/oa/getoa");
  assert.equal(captured.init.headers.access_token, "token");
  assert.equal(value.data.name, "MineFlow");
});

test("mutating calls are not automatically retried", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return new Response('{"error":-1,"message":"busy"}', { status: 500 }); };
  await assert.rejects(() => new ZaloClient(config, fetchImpl).sendConsultationText({ userId: "u", text: "hi" }), ZaloApiError);
  assert.equal(calls, 1);
});

test("OA code exchange keeps secret in header", async () => {
  let captured;
  const fetchImpl = async (url, init) => { captured = { url, init }; return new Response('{"access_token":"a"}'); };
  await new ZaloClient(config, fetchImpl).exchangeOaCode({ code: "code", codeVerifier: "v".repeat(43) });
  assert.equal(captured.init.headers.secret_key, "secret");
  assert.match(captured.init.body, /grant_type=authorization_code/);
});

