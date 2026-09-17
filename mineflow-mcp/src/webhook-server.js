import http from "node:http";
import { loadConfig, requireValue } from "./config.js";
import { createIdempotencyStore, eventId, verifyZEventSignature } from "./webhook.js";

const config = loadConfig();
const store = createIdempotencyStore(config.idempotencyTtlMs);

export function createWebhookServer({ onEvent = event => console.log(JSON.stringify({ type: "zalo_event", event })) } = {}) {
  return http.createServer((req, res) => {
    if (req.method !== "POST" || req.url !== config.webhookPath) { res.writeHead(404).end(); return; }
    const chunks = [];
    let size = 0;
    req.on("data", chunk => {
      size += chunk.length;
      if (size > 1_000_000) req.destroy(); else chunks.push(chunk);
    });
    req.on("end", () => {
      const rawBody = Buffer.concat(chunks).toString("utf8");
      let event;
      try { event = JSON.parse(rawBody); } catch { res.writeHead(400).end("invalid json"); return; }
      const timestamp = String(event.timestamp || "");
      if (!timestamp || Math.abs(Date.now() - Number(timestamp)) > config.maxSkewMs) { res.writeHead(401).end("stale timestamp"); return; }
      const signature = req.headers["x-zevent-signature"];
      const valid = verifyZEventSignature({ appId: String(event.app_id || requireValue(config.appId, "ZALO_APP_ID")), rawBody, timestamp, oaSecretKey: requireValue(config.oaSecretKey, "ZALO_OA_SECRET_KEY"), signature });
      if (!valid) { res.writeHead(401).end("invalid signature"); return; }
      if (!store.accept(eventId(rawBody))) { res.writeHead(200).end("duplicate"); return; }
      Promise.resolve(onEvent(event)).then(() => res.writeHead(200).end("ok"), () => res.writeHead(500).end("handler failed"));
    });
  });
}

if (process.argv[1] && import.meta.url === new URL(`file:///${process.argv[1].replaceAll("\\", "/")}`).href) {
  createWebhookServer().listen(config.webhookPort, () => console.error(`Zalo webhook listening on :${config.webhookPort}${config.webhookPath}`));
}

