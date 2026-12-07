/**
 * Stackra file contract:
 * Purpose: `AppStoreConnectIntegration`, the provider description of Apple's App Store Connect API
 *          (`app-store-connect`) for a scope's own store account (ADR 0439 decision 8, bring your own): each call
 *          carries a JWT the managed client signs with the account's API key (ES256, `kid` the key id, `iss` the
 *          issuer id, `aud` `appstoreconnect-v1`, at most 20 minutes, as Apple requires).
 * Boundary: static and the same for every scope; no platform secret: a scope always brings its own key. With no such
 *           connection, Runway publishes under the platform's account (managed), which is no connection at all.
 *           Certification pending: written from Apple's public API documentation, not yet run against an account.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0308 (rules 1, 4 and 9); app-shells D14; STA-3666.
 */
import { Duration } from "@stackra/contracts";
import {
  AuthType,
  ConnectionLevel,
  Integration,
  IntegrationCategory,
  IntegrationRole,
} from "@stackra/integrations";

/**
 * Describes how a Connection reaches App Store Connect with a scope's own API key.
 *
 * @example
 * const own = await connections.find(AppStoreConnectConnection);
 */
export class AppStoreConnectIntegration extends Integration({
  provider: "app-store-connect",
  category: IntegrationCategory.AppStores,
  roles: [IntegrationRole.Driver],
  levels: [ConnectionLevel.Scope],
  auth: {
    type: AuthType.Jwt,
    algorithm: "ES256",
    key: "{privateKey}",
    keyId: "{keyId}",
    issuer: "{issuerId}",
    audience: "appstoreconnect-v1",
    expiresIn: Duration.minutes(20),
  },
  baseUrl: "https://api.appstoreconnect.apple.com/v1",
}) {}
