export function loadConfig(env = process.env) {
  return {
    appId: env.ZALO_APP_ID,
    appSecret: env.ZALO_APP_SECRET,
    accessToken: env.ZALO_OA_ACCESS_TOKEN,
    refreshToken: env.ZALO_OA_REFRESH_TOKEN,
    oaSecretKey: env.ZALO_OA_SECRET_KEY,
    webhookPort: Number(env.ZALO_WEBHOOK_PORT || 8787),
    webhookPath: env.ZALO_WEBHOOK_PATH || "/webhooks/zalo",
    maxSkewMs: Number(env.ZALO_WEBHOOK_MAX_SKEW_MS || 300000),
    idempotencyTtlMs: Number(env.ZALO_WEBHOOK_IDEMPOTENCY_TTL_MS || 86400000),
    timeoutMs: Number(env.ZALO_HTTP_TIMEOUT_MS || 10000),
    maxRetries: Number(env.ZALO_HTTP_MAX_RETRIES || 3)
  };
}

export function requireValue(value, name) {
  if (!value) throw new Error(`Missing required server configuration: ${name}`);
  return value;
}

