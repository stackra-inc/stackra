/**
 * Stackra file contract:
 * Purpose: `MemoryRunnerIdentitiesDriver`, the `memory` driver of the `RunnerIdentities` port: answers the identity a
 *          test set for each runner key, for unit tests of `proveRunner` and of the commands it gates.
 * Boundary: no network and no file. A runner the test set no identity for is refused, as a machine without that
 *           runner's credential file would be.
 * Runtime: node
 * Governing contract: ADR 0523 (amendment of 2026-12-09); ADR 0263; STA-3856.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { RunnerIdentities } from "#core/ports/runner-identities.port";
import type { RunnerIdentity } from "#core/types/runner-identity.type";
import type { RunwayRunner } from "#core/types/runway-runner.type";

/**
 * Runner identities in memory.
 *
 * @example
 * const identities = new MemoryRunnerIdentitiesDriver();
 * identities.identities.set("build-box", "4f6c…");
 * await identities.vouch(runner); // { identityId: "4f6c…" }
 */
export class MemoryRunnerIdentitiesDriver extends Driver(RunnerIdentities) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** The identity id the "vault" vouches for, by runner key. */
  readonly identities = new Map<string, string>();

  /** The runner keys asked, in order. */
  readonly calls: string[] = [];

  /** The identity set for `runner.key`. */
  override async vouch(runner: RunwayRunner): Promise<RunnerIdentity> {
    this.calls.push(runner.key);
    const identityId = this.identities.get(runner.key);
    if (identityId === undefined)
      throw new RunwayUnresolvedError(
        `runner ${runner.key}: ${runner.credentials} does not exist or cannot be read here: this is not that runner`,
      );
    return { identityId };
  }
}
