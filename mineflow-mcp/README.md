# MineFlow Zalo MCP

An intentionally small, source-gated MCP server for Zalo OA and ZBS. It exposes only operations confirmed in official Zalo documentation; it is not an arbitrary request proxy.

## Implemented surface

| Area | MCP tool / service | Official source |
|---|---|---|
| OA OAuth v4 + PKCE | `zalo_oa_authorization_url`, `zalo_oa_exchange_code`, `zalo_oa_refresh_token` | https://docs.zaloplatforms.com/docs/OA |
| OA metadata | `zalo_oa_get_info` | https://docs.zaloplatforms.com/docs/OA |
| OA consultation text | `zalo_oa_send_consultation_text` | https://docs.zaloplatforms.com/docs/OA/tin-nhan/tin-tu-van/gui-tin-tu-van-dinh-kem-anh |
| ZBS template by UID | `zalo_zbs_send_uid_template` | https://docs.zaloplatforms.com/docs/ZBS/gui-tin-template-qua-uid/api-gui-tin-qua-uid |
| ZBS template by phone hash | `zalo_zbs_send_hash_phone_template` | https://docs.zaloplatforms.com/docs/ZBS/gui-tin-template-qua-sdt/api-gui-tin-qua-sdt/api-gui-tin-su-dung-hash-phone |
| Signed webhooks | `npm run webhook` | https://docs.zaloplatforms.com/docs/ZBS/quan-ly-template/template-webhook/su-kien-thay-doi-trang-thai-template |

The broader inventory and coverage record is in `docs/research/zalo-official-docs.md`. A capability absent from this table has not been exposed merely because a similar endpoint exists elsewhere.

## Setup

1. Use Node.js 20 or later and run `npm install`.
2. Copy `.env.example` to `.env` and inject values with your process/secret manager. Node does not load `.env` automatically; production should use the platform's secret injection.
3. Configure an MCP client to launch `node /absolute/path/to/src/index.js` with the listed environment variables.
4. For webhooks, expose `npm run webhook` through HTTPS and configure that exact public URL in Zalo for Developers.

## OAuth/token lifecycle

Generate a cryptographically random `state` and PKCE `code_verifier` in MineFlow, persist them server-side with a short expiry, and pass the derived challenge to `zalo_oa_authorization_url`. Validate returned state before calling `zalo_oa_exchange_code`. Store returned access and refresh tokens encrypted in a secret store. Refresh server-side, replace both tokens atomically when Zalo returns a new pair, and never log them.

## Webhook security and idempotency

The listener hashes `appId + exact raw JSON body + timestamp + OA secret key`, compares the `X-ZEvent-Signature` in constant time, rejects stale timestamps, and deduplicates the raw event digest. The included in-memory store is suitable for one process only; use Redis or a transactional database with TTL/unique constraints for multiple instances. Put durable work on a queue and acknowledge only after enqueue succeeds.

## Retry behavior

Read-only calls retry boundedly on timeouts, 429 and 5xx with exponential backoff. Message sends do **not** retry automatically because a lost response could otherwise create duplicate paid messages. Use a caller-owned idempotency/tracking record and reconcile before an explicit retry.

## Mini App boundary

Mini App/ZMP APIs are client-side capabilities. `ZALO_APP_SECRET`, OA access/refresh tokens and `ZALO_OA_SECRET_KEY` belong only in MineFlow's trusted backend. Do not embed them in Mini App JavaScript, app config, source maps or client-visible network responses.

## Tests

Run `npm test`. Tests use mocked HTTP and do not send messages or require live credentials.

