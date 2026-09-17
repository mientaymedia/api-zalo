import { setTimeout as delay } from "node:timers/promises";
import { requireValue } from "./config.js";

export class ZaloApiError extends Error {
  constructor(message, { status, code, retryable = false, details } = {}) {
    super(message);
    this.name = "ZaloApiError";
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

export class ZaloClient {
  constructor(config, fetchImpl = fetch) {
    this.config = config;
    this.fetch = fetchImpl;
  }

  async request(url, { method = "GET", token, headers = {}, body, form, idempotent = false } = {}) {
    const attempts = idempotent ? this.config.maxRetries + 1 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);
      try {
        const response = await this.fetch(url, {
          method,
          headers: {
            ...(token ? { access_token: token } : {}),
            ...(body ? { "content-type": "application/json" } : {}),
            ...(form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
            ...headers
          },
          body: body ? JSON.stringify(body) : form?.toString(),
          signal: controller.signal
        });
        const text = await response.text();
        let payload;
        try { payload = text ? JSON.parse(text) : {}; } catch { payload = { raw: text }; }
        const zaloFailed = typeof payload?.error === "number" && payload.error !== 0;
        if (response.ok && !zaloFailed) return payload;
        const retryable = response.status === 429 || response.status >= 500;
        if (retryable && attempt + 1 < attempts) {
          const retryAfter = Number(response.headers.get("retry-after"));
          await delay(Number.isFinite(retryAfter) ? retryAfter * 1000 : 250 * 2 ** attempt);
          continue;
        }
        throw new ZaloApiError(payload?.message || `Zalo HTTP ${response.status}`, {
          status: response.status,
          code: payload?.error,
          retryable,
          details: payload
        });
      } catch (error) {
        if (error instanceof ZaloApiError) throw error;
        const retryable = error?.name === "AbortError" || error instanceof TypeError;
        if (retryable && attempt + 1 < attempts) {
          await delay(250 * 2 ** attempt);
          continue;
        }
        throw new ZaloApiError(error?.name === "AbortError" ? "Zalo request timed out" : "Zalo network request failed", { retryable, details: String(error) });
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  buildOaAuthorizationUrl({ redirectUri, state, codeChallenge }) {
    const url = new URL("https://oauth.zaloapp.com/v4/oa/permission");
    url.search = new URLSearchParams({ app_id: requireValue(this.config.appId, "ZALO_APP_ID"), redirect_uri: redirectUri, state, code_challenge: codeChallenge }).toString();
    return url.toString();
  }

  exchangeOaCode({ code, codeVerifier }) {
    return this.request("https://oauth.zaloapp.com/v4/oa/access_token", {
      method: "POST",
      headers: { secret_key: requireValue(this.config.appSecret, "ZALO_APP_SECRET") },
      form: new URLSearchParams({ app_id: requireValue(this.config.appId, "ZALO_APP_ID"), code, grant_type: "authorization_code", code_verifier: codeVerifier })
    });
  }

  refreshOaToken({ refreshToken = this.config.refreshToken } = {}) {
    return this.request("https://oauth.zaloapp.com/v4/oa/access_token", {
      method: "POST",
      headers: { secret_key: requireValue(this.config.appSecret, "ZALO_APP_SECRET") },
      form: new URLSearchParams({ app_id: requireValue(this.config.appId, "ZALO_APP_ID"), refresh_token: requireValue(refreshToken, "ZALO_OA_REFRESH_TOKEN"), grant_type: "refresh_token" })
    });
  }

  getOaInfo(token = this.config.accessToken) {
    return this.request("https://openapi.zalo.me/v2.0/oa/getoa", { token: requireValue(token, "ZALO_OA_ACCESS_TOKEN"), idempotent: true });
  }

  sendConsultationText({ userId, text, token = this.config.accessToken }) {
    return this.request("https://openapi.zalo.me/v3.0/oa/message/cs", { method: "POST", token: requireValue(token, "ZALO_OA_ACCESS_TOKEN"), body: { recipient: { user_id: userId }, message: { text } } });
  }

  sendUidTemplate({ userId, templateId, templateData, token = this.config.accessToken }) {
    return this.request("https://openapi.zalo.me/v3.0/oa/message/template", { method: "POST", token: requireValue(token, "ZALO_OA_ACCESS_TOKEN"), body: { user_id: userId, template_id: templateId, template_data: templateData } });
  }

  sendHashPhoneTemplate({ hashPhone, templateId, templateData, trackingId, token = this.config.accessToken }) {
    return this.request("https://business.openapi.zalo.me/message/template/hashphone", { method: "POST", token: requireValue(token, "ZALO_OA_ACCESS_TOKEN"), body: { hash_phone: hashPhone, template_id: templateId, template_data: templateData, tracking_id: trackingId } });
  }
}

