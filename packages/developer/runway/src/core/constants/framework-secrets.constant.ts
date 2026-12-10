/**
 * Stackra file contract:
 * Purpose: `FRAMEWORK_SECRETS`, the secret and configuration names Stackra packages read whose value no product
 *          should have to invent (STA-4008, found while preparing Figentra OS staging, STA-3888), each with how
 *          Runway makes it:
 *          - `STACKRA_EVENTS_SIGNING_KEY` (`@stackra/outbox`, the cross-app relay's signer): an Ed25519 key pair;
 *          - `ACCESS_LOG_EXPORT_TOKEN` (`@stackra/access-log`, the bearer of the HTTPS audit export sink): 32 random
 *            bytes; unused until `access_log.exportUrl` is set, and a Worker refuses an empty binding at boot;
 *          - `STACKRA_ACCESS_LOG_SINK` (`@stackra/access-log`, `AccessLogConfig.sink`): a driver name, `postgres` by
 *            default (`memory` is not durable, so it is not allowed here);
 *          - `STACKRA_COMMAND_AUDIT_SCOPE` (`@stackra/access-log`, `AccessLogConfig.commandAuditScope`): the public id
 *            (`scp_…`) of the platform's operations tenant, minted once so it is known before the tenant row exists;
 *          - `STACKRA_MARKET_PACKS_SOURCE` (`@stackra/market-packs`, `MarketPacksConfig.source`): a driver name,
 *            `store` by default (`bundled` is the interim source; `memory` is for tests);
 *          - `ZITADEL_CLAIMS_SIGNING_KEY` (a product's ZITADEL claims endpoint): issued once by ZITADEL when the claims
 *            target is created, so `runway identity apply` writes it and the vault never generates it.
 *          `vaultLayoutOf` declares each row that has a `format` when a Worker member binds the name and the `vault`
 *          section does not declare it (as it does for the tenant root key ring), so `runway secrets ensure` makes it;
 *          the vault schema refuses a declaration that contradicts a row (another format, a value outside `allowed`,
 *          or any `generate` for an issued name).
 * Boundary: data only; frozen. Names and allowed configuration values, never a secret value. Runway does not depend
 *           on the packages it names, so each `allowed` list mirrors that package's driver list (`ACCESS_LOG_SINK_DRIVERS`,
 *           `RESOLVED_PACK_SOURCE_DRIVERS`) minus `memory`, and a test pins the two equal.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09: framework secret formats); ADR 0511 (decision 16); ADR 0173;
 *                     ADR 0541 (no memory store when deployed); ADR 0206 (the claims action); STA-4008.
 */
import { SecretFormat } from "#core/enums/secret-format.enum";
import type { FrameworkSecret } from "#core/types/framework-secret.type";

/** The framework-read names, by name. */
export const FRAMEWORK_SECRETS: Readonly<Record<string, FrameworkSecret>> = Object.freeze({
  STACKRA_EVENTS_SIGNING_KEY: {
    reader: "@stackra/outbox EventsRelayConfig.signingKey (Ed25519EventSignerDriver)",
    expects: "an Ed25519 private key, PKCS#8 DER as base64url",
    format: SecretFormat.Ed25519KeyPair,
  },
  ACCESS_LOG_EXPORT_TOKEN: {
    reader: "@stackra/access-log AccessLogOptions.exportToken (the https audit export sink)",
    expects: "the bearer token the export endpoint accepts",
    format: SecretFormat.Random32,
  },
  STACKRA_ACCESS_LOG_SINK: {
    reader: "@stackra/access-log AccessLogConfig.sink",
    expects: "an access-log sink driver name",
    format: SecretFormat.Literal,
    value: "postgres",
    allowed: ["postgres", "outbox"],
  },
  STACKRA_COMMAND_AUDIT_SCOPE: {
    reader: "@stackra/access-log AccessLogConfig.commandAuditScope",
    expects: "the public id (scp_…) of the platform's operations tenant",
    format: SecretFormat.PublicId,
    prefix: "scp",
  },
  STACKRA_MARKET_PACKS_SOURCE: {
    reader: "@stackra/market-packs MarketPacksConfig.source",
    expects: "a resolved-pack source driver name",
    format: SecretFormat.Literal,
    value: "store",
    allowed: ["store", "bundled"],
  },
  ZITADEL_CLAIMS_SIGNING_KEY: {
    reader: "the product's ZITADEL claims endpoint (ClaimsOptions.signingKey)",
    expects: "the HMAC key ZITADEL issues with the stackra-claims target",
    issuedBy: "runway identity apply",
  },
});
