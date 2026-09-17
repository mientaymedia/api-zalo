import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadConfig } from "./config.js";
import { ZaloClient } from "./zalo-client.js";

const client = new ZaloClient(loadConfig());
const server = new McpServer({ name: "mineflow-zalo", version: "0.1.0" });
const result = value => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });

server.tool("zalo_oa_authorization_url", "Build an OA OAuth v4 PKCE authorization URL. Generate and retain state/code_verifier on the trusted server.", {
  redirect_uri: z.string().url(), state: z.string().min(16), code_challenge: z.string().min(43)
}, args => result({ authorization_url: client.buildOaAuthorizationUrl({ redirectUri: args.redirect_uri, state: args.state, codeChallenge: args.code_challenge }) }));

server.tool("zalo_oa_exchange_code", "Exchange an OA authorization code using a server-held app secret and PKCE verifier.", {
  code: z.string().min(1), code_verifier: z.string().min(43)
}, args => client.exchangeOaCode({ code: args.code, codeVerifier: args.code_verifier }).then(result));

server.tool("zalo_oa_refresh_token", "Refresh OA access/refresh tokens. Tokens are returned to the trusted MCP caller and are never logged.", {
  refresh_token: z.string().optional()
}, args => client.refreshOaToken({ refreshToken: args.refresh_token }).then(result));

server.tool("zalo_oa_get_info", "Get the authorized Official Account information.", {}, () => client.getOaInfo().then(result));

server.tool("zalo_oa_send_consultation_text", "Send a consultation text to a Zalo user. Zalo eligibility, interaction windows and quota rules still apply.", {
  user_id: z.string().min(1), text: z.string().min(1).max(2000)
}, args => client.sendConsultationText({ userId: args.user_id, text: args.text }).then(result));

server.tool("zalo_zbs_send_uid_template", "Send an approved ZBS template to a user UID. Requires the documented Send Messages permission.", {
  user_id: z.string().min(1), template_id: z.string().min(1), template_data: z.record(z.unknown())
}, args => client.sendUidTemplate({ userId: args.user_id, templateId: args.template_id, templateData: args.template_data }).then(result));

server.tool("zalo_zbs_send_hash_phone_template", "Send an approved ZBS template to a SHA-256 phone hash. Requires Send via phone permission.", {
  hash_phone: z.string().regex(/^[a-fA-F0-9]{64}$/), template_id: z.string().min(1), template_data: z.record(z.unknown()), tracking_id: z.string().min(1).max(48)
}, args => client.sendHashPhoneTemplate({ hashPhone: args.hash_phone.toLowerCase(), templateId: args.template_id, templateData: args.template_data, trackingId: args.tracking_id }).then(result));

server.resource("zalo-security-model", "zalo://knowledge/security-model", async () => ({ contents: [{ uri: "zalo://knowledge/security-model", mimeType: "text/markdown", text: "# Security model\n\nAll app secrets, OA access/refresh tokens and OA secret keys are server-side only. Mini Apps may call only client-side ZMP APIs and a MineFlow backend; they must never receive these secrets. OAuth state and PKCE verifiers must be generated, stored and validated by the trusted backend. The webhook handler verifies the exact raw JSON body before parsing/processing, enforces timestamp freshness and deduplicates deliveries." }] }));

await server.connect(new StdioServerTransport());

