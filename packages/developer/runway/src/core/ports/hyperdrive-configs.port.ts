/**
 * Stackra file contract:
 * Purpose: the `HyperdriveConfigs` port: Cloudflare Hyperdrive in front of a Figentra Data database for a Workers
 *          target (ADR 0544 decision 3, ADR 0542 decision 3): create or update a configuration, describe it, remove it.
 * Boundary: an abstract class that is its own token. Caching is never on: `spec.caching` is the literal `false` and a
 *           driver always sends caching disabled; a live configuration found with caching on is drift. The password
 *           is the one value a caller passes in memory; a driver sends it only inside its request and never logs it.
 *           The id it answers is not a secret. Drivers: `cloudflare-api` and `memory` in `@stackra/runway/node`.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 3, 7, 9; Contract; proposed, STA-3616); ADR 0542 (decision 3); ADR 0263.
 */
import { Port } from "@stackra/contracts";

import type { HyperdriveRef } from "#core/types/hyperdrive-ref.type";
import type { HyperdriveSpec } from "#core/types/hyperdrive-spec.type";
import type { HyperdriveState } from "#core/types/hyperdrive-state.type";

/** The port that creates, reads and removes Cloudflare Hyperdrive configurations for a database. */
export abstract class HyperdriveConfigs extends Port {
  /** The driver's name (`cloudflare-api`, `memory`). */
  abstract readonly driver: string;

  /** Creates or updates `spec.name` with caching off; answers its id. */
  abstract ensure(spec: HyperdriveSpec, password: string): Promise<HyperdriveRef>;

  /** The live configuration named `name`, or null. */
  abstract describe(name: string): Promise<HyperdriveState | null>;

  /** Removes the configuration; a missing one is not an error. */
  abstract remove(ref: HyperdriveRef): Promise<void>;
}
