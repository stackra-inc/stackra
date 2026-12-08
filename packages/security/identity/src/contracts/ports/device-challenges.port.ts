/**
 * Stackra file contract:
 * Purpose: the `DeviceChallenges` port: the single-use server challenges a native app's device proof is made for
 *          (STA-3682). `issue` keeps a challenge's hash until it lapses; `consume` spends it once.
 * Boundary: an abstract class that is its own token. Only the challenge's SHA-256 is kept. `consume` is atomic per hash:
 *           exactly one caller gets `true` for a fresh challenge, and a lapsed or spent one is `false`. This package
 *           ships the memory driver; a deployment with several instances binds a shared one (Postgres or D1).
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */
import { Port } from "@stackra/contracts";

/**
 * Keeps device challenges.
 *
 * @example
 * await challenges.issue(hash, expiresAt);
 * if (!(await challenges.consume(hash, new Date()))) return DeviceProofOutcome.Invalid;
 */
export abstract class DeviceChallenges extends Port {
  /** Type-only port key, so `DriverName<DeviceChallenges>` narrows to this port's drivers. */
  declare readonly "~key": "identity.DeviceChallenges";

  /** Keeps the challenge with `hash` until `expiresAt`. */
  abstract issue(hash: string, expiresAt: Date): Promise<void>;

  /** Spends the challenge with `hash` at `at`: `true` once for a fresh one, `false` for a lapsed, spent or unknown one. */
  abstract consume(hash: string, at: Date): Promise<boolean>;
}
