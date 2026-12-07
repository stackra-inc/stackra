/**
 * Stackra file contract:
 * Purpose: `GooglePlayIntegration`, the provider description of the Google Play Developer API (`google-play`) for a
 *          scope's own Play Console service account (ADR 0439 decision 8, bring your own): the managed client signs a
 *          JWT assertion with the service account's key and trades it at Google's token endpoint for a short-lived
 *          token with the `androidpublisher` scope (RFC 7523), cached until it expires.
 * Boundary: static and the same for every scope; no platform secret: a scope always brings its own service account.
 *           With no such connection, Runway publishes under the platform's account (managed), which is no connection.
 *           Certification pending: written from Google's public API documentation, not yet run against an account.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0308 (rules 1, 4 and 9); app-shells D14; STA-3666.
 */
import {
  AuthType,
  ConnectionLevel,
  Integration,
  IntegrationCategory,
  IntegrationRole,
} from "@stackra/integrations";

/**
 * Describes how a Connection reaches Google Play with a scope's own service account.
 *
 * @example
 * const own = await connections.find(GooglePlayConnection);
 */
export class GooglePlayIntegration extends Integration({
  provider: "google-play",
  category: IntegrationCategory.AppStores,
  roles: [IntegrationRole.Driver],
  levels: [ConnectionLevel.Scope],
  auth: {
    type: AuthType.OAuth2JwtBearer,
    tokenUrl: "https://oauth2.googleapis.com/token",
    key: "{privateKey}",
    keyId: "{privateKeyId}",
    issuer: "{clientEmail}",
    scopes: ["https://www.googleapis.com/auth/androidpublisher"],
  },
  baseUrl: "https://androidpublisher.googleapis.com/androidpublisher/v3",
}) {}
