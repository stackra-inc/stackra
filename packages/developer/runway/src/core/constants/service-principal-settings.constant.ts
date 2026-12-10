/**
 * Stackra file contract:
 * Purpose: `SERVICE_PRINCIPAL_SETTINGS`, the fixed names `runway principals` works with (STA-3586): the config key a
 *          receiving member's accepted callers go under (`identity.service_principals`, `@stackra/identity`'s
 *          `ServicePrincipalsConfig`), the config key and field a calling member may rename its key secret with
 *          (`identity.service_tokens.keySecret`) and that secret's default name, how long an issued key lives by
 *          default, how close to its expiry a caller's key is renewed on a run without `--rotate`, how long a
 *          replaced key stays valid before a run revokes it (STA-3977 F9), and the names of the job variables the ZITADEL driver reads (the issuer, the provisioner's token
 *          and the organisation the accounts live in).
 * Boundary: data only; frozen. Names, never values: the provisioner's token is a CI secret the job's environment
 *           holds (the secrets-decrypt action puts it there), and runway reads it per request.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0173 (secrets are names); ADR 0294 (decision 19: runway values are the
 *                     last config layer); STA-3565; STA-3567; STA-3586.
 */

/** The names `runway principals` uses. */
export const SERVICE_PRINCIPAL_SETTINGS = Object.freeze({
  /** The config key a receiving member lists its accepted callers under (`principals`). */
  rowsConfig: "identity.service_principals",
  /** The config key whose `keySecret` field names the calling member's key secret. */
  tokensConfig: "identity.service_tokens",
  /** The key secret's name when the calling member's config does not rename it (`ServiceTokensConfig.keySecret`). */
  keySecret: "IDENTITY_SERVICE_ACCOUNT_KEY",
  /** How long an issued key lives unless the command says otherwise, in days. */
  keyLifetimeDays: 365,
  /**
   * A caller whose longest-lived key expires within this many days (or within half the asked key life, if that is
   * shorter) gets a new key on an applied run without `--rotate`, so a scheduled run keeps keys from running out.
   */
  renewWithinDays: 30,
  /**
   * How long the keys a newer key replaced stay valid, in hours (STA-3977 F9). An applied run revokes every key but
   * the newest once the newest is this old, so a Worker still running on the old key has a day to pick up the new
   * one, and a leaked old key does not stay valid for the rest of its life (up to `--key-days`).
   */
  revokeReplacedAfterHours: 24,
  /** The job variables the ZITADEL driver reads. */
  variables: Object.freeze({
    /** The ZITADEL instance's URL (`https://id.example.com`); public. */
    issuer: "STACKRA_ZITADEL_ISSUER",
    /** A token of a ZITADEL user that may manage service accounts in the organisation; a CI secret. */
    token: "STACKRA_ZITADEL_PROVISIONER_TOKEN",
    /** The organisation the service accounts live in; optional, the token's own organisation when unset. */
    organization: "STACKRA_ZITADEL_ORGANIZATION_ID",
  }),
});
