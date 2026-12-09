/**
 * Stackra file contract:
 * Purpose: `OidcJsonWebKeysDriver` (`oidc`), the `JsonWebKeys` driver that reads `BearerConfig.issuer`'s discovery
 *          document and key set over HTTPS, cached in memory for `BearerConfig.keysSeconds` and refetched once when a
 *          `kid` is unknown (`jwksKeySource`, shared with the edge Worker), each fetch bounded by
 *          `BearerConfig.keysTimeout`.
 * Boundary: one cache per driver instance (a singleton, so one per process). The issuer is configuration; an issuer
 *           that cannot be reached throws, which the server answers as a failure, never as a bad token.
 *           It lists `worker` in `runtimes` (ADR 0542 decision 5, amended: a `./server` driver may opt in as a `./node`
 *           one does): it fetches the issuer's JWKS through `outboundFetch` (`jwksKeySource`) and the bearer check
 *           verifies with Web Crypto, so the Workers wiring of a service keeps it.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decision 8: tokens verified by JWKS); ADR 0294 (decisions 4 and 16);
 *                     ADR 0542 (decision 5); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Driver } from "@stackra/container";

import type { BearerConfig } from "#config/bearer.config";
import { JsonWebKeys } from "#contracts/ports/json-web-keys.port";
import { jwksKeySource } from "#core/functions/jwks-key-source.function";

/**
 * The issuer's keys over OIDC discovery.
 *
 * @example
 * const jwk = await new OidcJsonWebKeysDriver(config).find("kid-1");
 */
export class OidcJsonWebKeysDriver extends Driver(JsonWebKeys, {
  runtimes: ["node", "worker"],
}) {
  /** The cached key lookup. */
  private readonly source: JsonWebKeys["find"];

  /**
   * @param config - the issuer, the key-set cache time and the timeout of each key-set fetch.
   */
  constructor(config: BearerConfig) {
    super();
    // The configured timeout, never the helper's default: the bearer-auth path waits on this fetch.
    this.source = jwksKeySource(config.issuer, config.keysSeconds, {
      timeout: config.keysTimeout,
    });
  }

  /** The public key of `kid`, or null. */
  find(kid: string): Promise<JsonWebKey | null> {
    return this.source(kid);
  }
}
