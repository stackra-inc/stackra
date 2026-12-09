/**
 * Stackra file contract:
 * Purpose: `EdgeOptions`, the shape of `EdgeConfig`: which driver answers the edge signing keys, which keeps the seen
 *          request ids, and the signing keys the `env` driver reads.
 * Boundary: a shape class; it registers this package's own schema (`EDGE_CONFIG_SCHEMA`) for itself when the module
 *           loads. The defaults are `memory` (ADR 0266 decision 2): with no key every signed request is refused, and a
 *           replay is refused per instance only. A deployment behind the edge names `env` (or `secrets`) for the keys
 *           and `cache` for the nonces in runway, binds a shared `Cache` driver (`valkey` or `postgres`) and sets the
 *           secret. The keys are the `STACKRA_EDGE_SIGNING_KEYS` secret (or the one `signingKeysSecret` names), never a
 *           value.
 * Runtime: isomorphic
 * Governing contract: ADR 0437 (decision 4); ADR 0266; ADR 0294 (decisions 4, 19 and 26); ADR 0173.
 */
import "#core/types/edge-driver-names.type";

import { Secret, StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { registerSchemas, Schema } from "@stackra/validation";

import type { EdgeNonceStore } from "#contracts/ports/edge-nonce-store.port";
import type { EdgeSigningKeys } from "#contracts/ports/edge-signing-keys.port";
import { EDGE_CONFIG_SCHEMA } from "#core/constants/edge-config-schema.constant";

/**
 * The edge signature's drivers and keys.
 * @example
 * export class EdgeConfig extends BaseEdgeConfig {
 *   override keys: DriverName<EdgeSigningKeys> = "env";
 * }
 */
export class EdgeOptions extends Schema {
  /** The edge Worker's signing keys, newest first, comma-separated (two during a rotation); empty until set. */
  @Secret("STACKRA_EDGE_SIGNING_KEYS")
  signingKeys = "";

  /**
   * Which driver answers the active signing keys: `memory` (tests), `env` (the secret above, read once at boot) or
   * `secrets` (the secret `signingKeysSecret` names, read from the bound `SecretStore` on every check). `bootApp` binds
   * the boot environment as that store and does not reload it (STA-2804), so with either driver a rotation needs a
   * restart today.
   */
  keys: DriverName<EdgeSigningKeys> = "memory";

  /** The secret name the `secrets` driver reads the keys by; its value is the secret store's, never here. */
  signingKeysSecret = "STACKRA_EDGE_SIGNING_KEYS";

  /**
   * Where seen request ids are kept: `memory` (per instance) or `cache` (the bound `Cache` through its atomic `add`,
   * shared by every instance on the same `valkey` or `postgres` store).
   */
  nonces: DriverName<EdgeNonceStore> = "memory";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep `nonces` `memory`; a deployed one
   * (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until it names a durable driver
   * (`refuseDevOnly`, ADR 0541 amendment of 2026-12-09).
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[EdgeOptions, EDGE_CONFIG_SCHEMA]]);
