/**
 * Stackra file contract:
 * Purpose: `WorkersAiSpeechIntegration`, the Cloudflare Workers AI listing for the assistant's cloud speech:
 *          recognition with Whisper, a bearer token, one connection per scope.
 * Boundary: a description only (ADR 0308); the speech calls are `WorkersAiSpeechConnection`'s, under the connection's
 *           account, through the managed client and its egress allowlist (the Cloudflare API origin only).
 * Runtime: isomorphic
 * Governing contract: ADR 0308; ADR 0376 (the speech port); ADR 0538 (decision 26); STA-3329.
 */
import { AuthType, ConnectionLevel, Integration, IntegrationCategory } from "@stackra/integrations";

/** Cloudflare Workers AI, for speech. */
export class WorkersAiSpeechIntegration extends Integration({
  provider: "workers_ai",
  category: IntegrationCategory.Ai,
  levels: [ConnectionLevel.Scope],
  auth: { type: AuthType.ApiKey, header: "Authorization", format: "Bearer {apiKey}" },
  baseUrl: "https://api.cloudflare.com/client/v4",
}) {}
