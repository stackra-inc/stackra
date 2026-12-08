/**
 * Stackra file contract:
 * Purpose: the `AppAttestKeys` port: where `AppleAppAttestVerifierDriver` keeps the App Attest keys it attested and
 *          their assertion counters (STA-3682).
 * Boundary: an abstract class that is its own token. `advance` is atomic per key: it moves the counter only when the
 *           stored one is below the new one, so two requests replaying one assertion cannot both pass. This package
 *           ships the memory driver; a deployment with several instances binds a shared one (Postgres or D1).
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */
import { Port } from "@stackra/contracts";

import type { AppAttestKey } from "#contracts/types/app-attest-key.type";

/**
 * Keeps attested App Attest keys.
 *
 * @example
 * await keys.put({ keyId, publicKeyInfo, counter: 0, environment: "production", lastUsedAt: now });
 * if (!(await keys.advance(keyId, 7, now))) return DeviceProofOutcome.Invalid; // a replay
 */
export abstract class AppAttestKeys extends Port {
  /** Type-only port key, so `DriverName<AppAttestKeys>` narrows to this port's drivers. */
  declare readonly "~key": "identity.AppAttestKeys";

  /** The key with `keyId`, or `undefined`. */
  abstract get(keyId: string): Promise<AppAttestKey | undefined>;

  /** Keeps a freshly attested key, replacing one with the same id. */
  abstract put(key: AppAttestKey): Promise<void>;

  /** Moves the key's counter to `counter` when the stored one is below it; `false` when it is not (a replay). */
  abstract advance(keyId: string, counter: number, at: Date): Promise<boolean>;
}
