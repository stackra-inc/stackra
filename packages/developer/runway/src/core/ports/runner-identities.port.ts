/**
 * Stackra file contract:
 * Purpose: the `RunnerIdentities` port: asks the vault a runner names to vouch for this machine. A driver logs in with
 *          the runner's machine-identity credential (read from its root-owned file on the machine) and answers the
 *          identity the vault says that credential belongs to; `proveRunner` compares it with the runner's pinned
 *          `identityId` (ADR 0523 amendment of 2026-12-09, STA-3856).
 * Boundary: an abstract class that is its own token. A driver never returns, logs or puts in an error the credential
 *           or the access token: it answers the identity id only, and revokes the token it got when it is done.
 *           Drivers: `infisical-universal-auth` and `memory` in `@stackra/runway/node`.
 * Runtime: isomorphic
 * Governing contract: ADR 0523 (amendment of 2026-12-09); ADR 0173; ADR 0263 (ports resolve by type); STA-3856.
 */
import { Port } from "@stackra/contracts";

import type { RunnerIdentity } from "#core/types/runner-identity.type";
import type { RunwayRunner } from "#core/types/runway-runner.type";

/** The port that has a runner's vault vouch for the machine it runs on. */
export abstract class RunnerIdentities extends Port {
  /** The driver's name (`infisical-universal-auth`, `memory`). */
  abstract readonly driver: string;

  /**
   * Logs in to `runner.vault` with the credential at `runner.credentials` and answers the identity the vault vouched
   * for; throws when the file is unsafe or missing, or the vault refuses the credential.
   */
  abstract vouch(runner: RunwayRunner): Promise<RunnerIdentity>;
}
