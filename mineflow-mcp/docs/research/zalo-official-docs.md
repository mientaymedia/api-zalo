# Zalo official documentation research for MineFlow MCP

> Research snapshot: 2026-09-17 (Asia/Bangkok). Sources are limited to Zalo-owned domains requested by the project (`docs.zaloplatforms.com`, `developers.zalo.me`, `miniapp.zaloplatforms.com`, `account.zalo.solutions`) and Zalo-owned links reached from them. This is a source-backed implementation inventory, not a claim that the entire documentation tree has been archived.

## Coverage and access status

| Source root | Status | What was readable |
|---|---|---|
| <https://docs.zaloplatforms.com/> | Readable | Current OA/OpenAPI, ZBS Template Message, Mini App SDK/Open API and Checkout SDK pages. This became the primary source because it exposes headings, prose, tables and code samples as HTML. |
| <https://developers.zalo.me/> | Landing page returned no readable body in the crawler | The newer Document Hub explicitly links this site for app creation/API Explorer. Do not claim page-level coverage of the legacy site. |
| <https://miniapp.zaloplatforms.com/> | Landing page returned no readable body in the crawler | Current Mini App content was readable through the official Document Hub under `/docs/MA/...`. |
| <https://account.zalo.solutions/> | JavaScript-only shell (`You need to enable JavaScript to run this app`) | Treat as an operator portal, not a public API specification. No undocumented endpoints were inferred from it. |

### Important limitation

The request to read “every word on every page” is larger than one bounded research pass and cannot be honestly marked complete. This pass verifies the architecture-critical material: OAuth/token lifecycle, permission groups, representative OA/user/message endpoints, webhook signatures, ZBS/Template Message, Mini App client permissions, partner-only Mini App Open APIs, Checkout server callbacks, and error examples. The URL inventory below is the crawl manifest for this pass; follow-on crawling must append pages and preserve their source URLs.

## Canonical entry points and product boundaries

- Open APIs hub: <https://docs.zaloplatforms.com/docs/OA>. It describes REST APIs, OAuth 2.0, webhooks, OA messaging, broadcasts, follower information, tags and media.
- OA operating model: <https://docs.zaloplatforms.com/docs/OA/bat-dau/kham-pha>. OA OpenAPI connects a Zalo App to one or more OAs and the business's server. Zalo sends HTTP `POST` events to the configured webhook URL. The page names four broad groups: messaging, calling, articles, and management.
- App creation: <https://docs.zaloplatforms.com/docs/OA/bat-dau/khoi-tao-ung-dung>. A Zalo App is required for OA, ZNS/ZBS, Zalo Shop and Mini App OpenAPI capabilities.
- OA API-to-permission map: <https://docs.zaloplatforms.com/docs/OA/bat-dau/gioi-thieu-official-account-api-va-cac-nhom-quyen>.
- ZBS overview: <https://docs.zaloplatforms.com/docs/ZBS>. ZBS covers OA, template messages over phone number or UID, MiniCRM, external-system integration and analytics. Prerequisites listed by the page are a verified business OA, linked Zalo App/OAuth token, ZBS Account for paid features, and a webhook-capable server.
- Mini App Open APIs overview: <https://docs.zaloplatforms.com/docs/MA/openApis/intro>. It distinguishes independent developers (API key; basic webhook/stats) from official solution partners (bulk Mini App creation/management, automated deploy/review, full API and webhook access). Partner-only capabilities must not be presented as generally public.
- Mini App SDK overview: <https://docs.zaloplatforms.com/mini-app-platform>. A Mini App is a client-side React/Vite web app using `zmp-sdk`; user information, location and phone permission flows happen inside the Zalo client.

## Authentication / OAuth v4

Source: <https://docs.zaloplatforms.com/docs/OA/bat-dau/xac-thuc-va-uy-quyen-cho-ung-dung-new>

### Lifetime and rotation rules

| Credential | Official rule |
|---|---|
| Authorization code | Single use; valid for 10 minutes. Callback receives `?code=<AUTHORIZATION_CODE>&oa_id=<OA_ID>`. |
| OA access token | Valid for 25 hours. A newly issued access token immediately invalidates the old access token. |
| Refresh token | Valid for 3 months; single use. Successful refresh invalidates the old refresh token and returns a new one. |

Zalo requires PKCE. Generate a different 43-character verifier (uppercase, lowercase and digits) for every request, compute the challenge as Base64 without padding of SHA-256 over the ASCII verifier, retain the verifier server-side, and bind it to the callback using `state` or equivalent callback state.

Token endpoint for both grants:

```http
POST https://oauth.zaloapp.com/v4/oa/access_token
Content-Type: application/x-www-form-urlencoded
secret_key: <app secret>
```

Authorization-code body: `code`, `app_id`, `grant_type=authorization_code`, and `code_verifier` when a challenge was configured. Refresh body: `refresh_token`, `app_id`, `grant_type=refresh_token`. Successful responses contain `access_token`, `refresh_token`, and `expires_in` (example `90000`). OA API calls pass the resulting token in the `access_token` request header.

Security mapping for MineFlow: all token exchange and rotation is server-side; serialize refreshes per OA because refresh tokens are one-time and the old access token is revoked immediately. Never expose `secret_key`, OA refresh token, Checkout `privateKey`, or payment-provider secrets to Mini App JavaScript.

### OA permission groups shown by the OAuth page

`Quyền gửi tin và thông báo qua OA`; `Quyền quản lý tin nhắn người dùng`; `Quyền quản lý thông tin OA`; `Quyền quản lý ads`; `Quyền quản lý bài viết`; `Quyền quản lý cửa hàng, đơn hàng`; `Quyền sử dụng chức năng gọi thoại`; `Quyền nhận sự kiện quản lý tin nhắn`; `Quyền nhận sự kiện quản lý người dùng`.

The detailed permission map additionally associates sending with CS text/image/file/user-information-request/quote/sticker, transaction and broadcast messages, anonymous-user messages, reactions, media upload and quota checks; management with OA info, user list/detail/update/delete, tags; ads with lead-form retrieval; and article management with article APIs. Source: <https://docs.zaloplatforms.com/docs/OA/bat-dau/gioi-thieu-official-account-api-va-cac-nhom-quyen>.

## Confirmed server-to-server endpoints

Only endpoints directly visible in official pages are listed.

| Area | Method and endpoint | Required/important fields | Permission / notes | Source |
|---|---|---|---|---|
| OA info | `GET https://openapi.zalo.me/v2.0/oa/getoa` | header `access_token` | OA information management | <https://docs.zaloplatforms.com/docs/OA/quan-ly/quan-ly-thong-tin-oa/lay-thong-tin-zalo-official-account> |
| User profile (legacy) | `GET https://openapi.zalo.me/v2.0/oa/getprofile?data={...}` | `data.user_id`, header token | Page says replaced by the newer “Lấy thông tin người dùng” API and stopped supporting business OAs from 2024-06-01; do not implement as default | <https://docs.zaloplatforms.com/docs/OA/v2/lay-thong-tin-khach-hang-quan-tam-oa> |
| Conversation | `GET https://openapi.zalo.me/v2.0/oa/conversation?data={...}` | `user_id`, `offset`, `count`; max 10 messages/request | User-message management | <https://docs.zaloplatforms.com/docs/OA/tin-nhan/quan-ly-tin-nhan/lay-thong-tin-tin-nhan-trong-mot-hoi-thoai> |
| Update custom user info | `POST https://openapi.zalo.me/v3.0/oa/user/update/custominfo` | JSON includes `user_id` and supported custom fields | Explicit “manage custom user information” permission | <https://docs.zaloplatforms.com/docs/OA/quan-ly/quan-ly-thong-tin-nguoi-dung/cap-nhat-thong-tin-tuy-bien-nguoi-dung> |
| CS image message | `POST https://openapi.zalo.me/v3.0/oa/message/cs` | `recipient.user_id`; optional `message.text` (max 2,000); media template with one image/GIF, URL or attachment ID | Response quota types include `reply`, `welcome_msg`, `sub_quota`, `purchase_quota`, `reward_quota`, or paid | <https://docs.zaloplatforms.com/docs/OA/tin-nhan/tin-tu-van/gui-tin-tu-van-dinh-kem-anh> |
| Transaction message (legacy transition) | `POST https://openapi.zalo.me/v3.0/oa/message/transaction` | `recipient.user_id`, template attachment; max 4 buttons, title max 35 | Official warning: legacy UID transaction and personal communication services stop 2026-03-01 in favor of ZBS Template Message | <https://docs.zaloplatforms.com/docs/OA/tin-nhan/tin-giao-dich/gui-tin-giao-dich> |
| Anonymous message | `POST https://openapi.zalo.me/v2.0/oa/message` | `recipient.anonymous_id`, `conversation_id`, message payload | Send messages/notifications permission | <https://docs.zaloplatforms.com/docs/OA/tin-nhan/cac-loai-tin-khac/gui-tin-nhan-dang-anh-den-nguoi-dung-an-danh> |
| Group text | `POST https://openapi.zalo.me/v3.0/oa/group/message` | `recipient.group_id`, `message.text` | Group-information management permission | <https://docs.zaloplatforms.com/docs/OA/nhom-chat-gmf/tin-nhan/text_message> |
| Call consent check | Docs say request URL `GET https://openapi.zalo.me/v2.0/oa/call/checkconsent` but their sample uses `curl -X POST` | query `data.phone` | Calling feature permission. Method discrepancy must be resolved with Zalo before implementation | <https://docs.zaloplatforms.com/docs/OA/goi-thoai/cap-quyen-goi/kiem-tra-nguoi-dung-da-cap-quyen-goi> |
| ZBS Template by UID | `POST https://openapi.zalo.me/v3.0/oa/message/template` | `user_id`, `template_id`, `template_data`; header token | Send-message permission; responses may identify purchase/reward/paid quota | <https://docs.zaloplatforms.com/docs/ZBS/gui-tin-template-qua-uid/api-gui-tin-qua-uid> |
| ZBS Template by hashed phone | `POST https://business.openapi.zalo.me/message/template/hashphone` | SHA-256 `hash_phone`, `template_id`, template-specific `template_data`, `tracking_id` (recommended <=48 chars, no special chars) | “Send by phone number” permission; AES/CBC/PKCS5Padding is available only by implementation arrangement | <https://docs.zaloplatforms.com/docs/ZBS/gui-tin-template-qua-sdt/api-gui-tin-qua-sdt/api-gui-tin-su-dung-hash-phone> |
| Mini App Journey Message | `POST https://openapi.zalo.me/v3.0/oa/message/platformtemplate` | headers `access_token`, `oa_messsage_token`; body `user_id`, predefined `template_id`, `template_data` | `oa_messsage_token` comes from meaningful Mini App interaction. Page spells the header with three `s`; preserve official spelling until tested | <https://docs.zaloplatforms.com/docs/MA/journeyMessage/send-journey-message> |

### Journey Message error table

`0` success; `-108` invalid user ID; `-118` user does not belong to the sending OA; `-122` invalid request-body format; `-124` invalid access token; `-604` OA message token over quota; `-603` OA message token unavailable/expired; `-602` unavailable template ID; `-601` template parameter mismatch.

## ZBS Template Message model, permissions and errors

Template definition source: <https://docs.zaloplatforms.com/docs/ZBS/quan-ly-template/bat-dau/gioi-thieu-chung-ve-template>. A template is pre-defined, registered and approved by ZBS; it is shared by phone-number and UID sending. Components define display structure; parameters define dynamic values.

Permission matrix source: <https://docs.zaloplatforms.com/docs/ZBS/bat-dau/gioi-thieu-ve-cac-nhom-quyen-thuoc-zbs-template-message>.

- Phone sending permissions cover sending, status, quota and quality APIs.
- Template-management permissions cover create/edit, upload images, list/detail/sample-data and rating information.
- UID sending uses the OA send-message permission.
- Webhook permissions are separate: phone-delivery/quota events, UID message events, and template-management events (ratings, template status/quality, Journey expiration/charging).

Error catalog: <https://docs.zaloplatforms.com/docs/ZBS/bang-ma-loi>. Representative verified values: `0` success, `-100` unknown error/retry later, `-101` invalid application, `-103` application not activated, `-104` invalid app secret, `-106` unsupported method, `-107` invalid message ID, `-108` invalid phone format, `-109` invalid template ID, `-115` insufficient ZBS balance, `-118` Zalo account absent/disabled, `-120` OA lacks feature permission/service package. The official page contains larger per-operation tables and should remain the runtime error registry source.

## Webhooks, verification and idempotency

Official signature examples use header `X-ZEvent-Signature` and define `mac = sha256(appId + data + timeStamp + OAsecretKey)`, where `data` is the JSON string sent in the event. Sources:

- Data-subject withdrawal event: <https://docs.zaloplatforms.com/docs/OA/webhook/quan-ly/su-kien-nguoi-dung-zalo-thuc-hien-quyen-chu-the-du-lieu>. Event `user_withdraw`; fields include `app_id`, `oa_id`, `user_id_by_app`, `user_id`, `timestamp`. Empty OA IDs/user IDs are possible when the app is not linked to an OA.
- Quick-response template click: <https://docs.zaloplatforms.com/docs/ZBS/quan-ly-template/template-webhook/su-kien-nguoi-dung-phan-hoi-template-phan-hoi-nhanh>. Requires receive-template-management-events permission. Event `user_click_response_button`; top-level `msg_id`, `app_id`, `oa_id`, `timestamp`; nested message has `submit_time`, `button_type=response`, `data`, `tracking_id`.

Implementation consequence: verification must use the exact raw JSON string/order expected by Zalo before parsing or re-serialization. Reject invalid signatures and stale timestamps. Zalo's pages above do not define a universal delivery ID or retry schedule; therefore MCP idempotency should use the strongest event-specific key available (for example event name + app/OA + `msg_id` or timestamp/user tuple), persist the processed key, and make handlers transactionally idempotent. This is an implementation safeguard, not a claimed Zalo protocol field.

## Mini App: client SDK versus server APIs

### Client-side SDK permissions

Source: <https://docs.zaloplatforms.com/docs/MA/api/user/authorization/authorize>.

| Scope | SDK API | Meaning |
|---|---|---|
| `scope.userInfo` | `getUserInfo` | User name/avatar (ID behavior is app-scoped) |
| `scope.userLocation` | `getLocation` | User location |
| `scope.userPhonenumber` | `getPhoneNumber` | Phone number |

`authorize({scopes:[...]})` returns a promise of boolean scope states. Error `-201` means the user refused. Zalo recommends requesting only at the point of need and checking `getSetting` first. If no scope is passed, userInfo is requested by default. The official overview demonstrates `getUserInfo({autoRequestPermission:true})` from `zmp-sdk`: <https://docs.zaloplatforms.com/mini-app-platform>.

These are client-side user-consent APIs, not MCP server tools. MineFlow may expose server-side orchestration/resources around results supplied by a Mini App, but must not pretend the MCP server can silently invoke a Zalo client permission dialog.

### Open APIs and partner boundary

The Open APIs overview explicitly limits independent apps to basic webhooks/stats and reserves bulk creation/management, automated deployment/review and full webhook types for signed solution partners: <https://docs.zaloplatforms.com/docs/MA/openApis/intro>. Any MCP tools for those advanced operations must be feature-gated and labeled “Solution Partner required”.

### Checkout server endpoints and secrets

- Order status: `GET https://payment-mini.zalo.me/api/transaction/get-status`, fields `orderId`, `appId`, `mac`; `mac = HMAC-SHA256(privateKey, "appId={appId}&orderId={orderId}&privateKey={privateKey}")`. Source: <https://docs.zaloplatforms.com/docs/MA/checkoutSdk/apis/getOrderStatus>.
- Update order status: POST to the method-specific endpoint (`.../{Mini-App-ID}/cod-callback-payment`, `bank-callback-payment`, `custom-callback-payment`, or `purchase-payment`) with `appId`, `orderId`, `resultCode`, `mac`, optional `interactToken`; result codes `1` success, `0` refunded, `-1` failed. Source: <https://docs.zaloplatforms.com/docs/MA/checkoutSdk/apis/updateOrderStatus>.
- Notify webhook: Checkout server POSTs `{data, mac}` for COD/bank choice. Verify HMAC-SHA256 over `appId`, `orderId`, `method`; respond with `returnCode=1` only after recording the event. Source: <https://docs.zaloplatforms.com/docs/MA/checkoutSdk/webhooks/notify>.
- Refund: `POST https://payment-mini.zalo.me/api/refund/create`, fields include app ID, transaction ID, amount, optional description and HMAC. Source: <https://docs.zaloplatforms.com/docs/MA/checkoutSdk/apis/createRefund>.

All Checkout private keys and payment-provider keys belong on the merchant server. The partner-only payment-channel management page even returns/configures `privateKey`, MoMo `secretKey`, VNPay `secretKey`, etc.; it is not safe Mini App bundle material: <https://docs.zaloplatforms.com/docs/MA/openApis/partner/apis/paymentChannel>.

## Images/diagrams that could not be read

The crawler returned cache misses for the following exact official URLs; they are retained at their source sections without inferred content:

- Open API feature illustrations: <https://docs.zaloplatforms.com/img/open-apis/feature-message.svg>, <https://docs.zaloplatforms.com/img/open-apis/feature-broadcast.svg>, <https://docs.zaloplatforms.com/img/open-apis/feature-user.svg>, <https://docs.zaloplatforms.com/img/open-apis/feature-webhook.svg>, <https://docs.zaloplatforms.com/img/open-apis/feature-tag.svg>, <https://docs.zaloplatforms.com/img/open-apis/feature-media.svg>.
- OA operating-flow diagram under “Quản lý dữ liệu và vận hành qua OA Open API”: <https://docs.zaloplatforms.com/assets/OA/img/Dev%20site%20-%20Flow%20use%20case%20%281%29.png>.
- The adjacent “Tương tác với người dùng qua OA Open API” diagram was exposed only as an image link by the crawler, but its direct URL was not returned; source section: <https://docs.zaloplatforms.com/docs/OA/bat-dau/kham-pha#tương-tác-với-người-dùng-qua-oa-open-api-như-sau>.
- App-creation and OAuth/API Explorer pages contain multiple screenshots exposed only as `Image`; retain the page URLs and do not infer UI labels beyond prose: <https://docs.zaloplatforms.com/docs/OA/bat-dau/khoi-tao-ung-dung> and <https://docs.zaloplatforms.com/docs/OA/bat-dau/xac-thuc-va-uy-quyen-cho-ung-dung-new>.

## MCP-facing normalized map

| Requested domain | Evidence-backed MCP surface | Guardrails |
|---|---|---|
| Authentication/OAuth | authorization URL state/PKCE resource; code exchange; serialized token refresh; token status | Secrets server-only; one-time refresh rotation; OA tenancy isolation |
| OA | get OA info; documented user/message/group operations | Tool enabled only when its exact permission is granted |
| Mini App | documentation/resources for consent scopes; Journey Message; Checkout server callbacks | Client consent calls are not server tools; partner APIs feature-gated |
| User | OA user lookup/list/detail/update/delete only as each exact page is verified; data-withdraw webhook | Legacy `getprofile` disabled by default |
| Message | CS, anonymous, group, conversation and ZBS template send | Enforce documented payload limits and migration/deprecation warnings |
| ZNS / Template Message | ZBS UID/phone/template resources and sends | Template must be approved; phone sends and some management require purchased/authorized features |
| Webhook | raw-body signature verification; event registry; idempotent ingest | No invented universal event ID/retry schedule |
| Order / Commerce | Mini App Checkout status/update/notify/refund; OA shop only after exact legacy page verification | Private keys server-only; do not expose partner-only tools generally |
| Analytics | Mini App stats and ZBS analytics as resources only after endpoint pages are individually verified | No endpoint inferred from dashboard UI |
| App Management | Zalo App metadata/config and advanced Mini App management | Advanced Mini App operations require Solution Partner status |
| Permissions/Scopes | OA OAuth permission registry, ZBS permission matrix, Mini App client scopes | Keep client scopes distinct from OA OAuth permissions |

## Remaining crawl queue (not yet page-complete)

1. Every child page linked by the OA permission matrix: all CS variants, broadcast, uploads, quota, current user list/detail, tags, articles, ads, shop/order and all webhook event schemas.
2. Full ZBS tree: template CRUD/media, phone send variants (plain/development/RSA/Journey), status/quota/quality endpoints and every webhook/error table row.
3. Full Mini App SDK tree, Open API key/signing docs, basic webhook/stats endpoints, SDK error table, Checkout `createOrder` parameters and all payment method errors.
4. Legacy `developers.zalo.me` pages still linked by current docs; they require an interactive browser/session because the root produced no readable HTML.
5. `account.zalo.solutions` operator workflows require JavaScript and likely authentication; record screenshots/URLs only with authorized interactive access.

Until that queue is finished, code should implement only the endpoints in the confirmed table or separately verified exact pages, and mark other tool definitions experimental/unavailable rather than guessing.

