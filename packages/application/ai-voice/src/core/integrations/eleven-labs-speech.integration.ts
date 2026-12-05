/**
 * Stackra file contract:
 * Purpose: `ElevenLabsSpeechIntegration`, the ElevenLabs listing for the assistant's cloud speech: recognition with
 *          Scribe and synthesis with Flash, a key in the `xi-api-key` header, one connection per scope.
 * Boundary: a description only (ADR 0308); the speech calls are `ElevenLabsSpeechConnection`'s. The base URL is the
 *           global host; an EU connection calls the EU residency host instead.
 * Runtime: isomorphic
 * Governing contract: ADR 0308; ADR 0376 (the speech port); ADR 0538 (decisions 5 and 26); STA-3329.
 */
import { AuthType, ConnectionLevel, Integration, IntegrationCategory } from "@stackra/integrations";

/** ElevenLabs, for speech. */
export class ElevenLabsSpeechIntegration extends Integration({
  provider: "elevenlabs",
  category: IntegrationCategory.Ai,
  levels: [ConnectionLevel.Scope],
  auth: { type: AuthType.ApiKey, header: "xi-api-key", format: "{apiKey}" },
  baseUrl: "https://api.elevenlabs.io",
}) {}
