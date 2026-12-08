/**
 * Stackra file contract:
 * Purpose: the `EgressPolicySource` port: the egress policy of a task, by the reference its calls carry (a code step's
 *          run reference, or a sandbox's task id), which the egress gateway applies.
 * Boundary: an abstract class that is its own token, keyed `sandbox.EgressPolicySource`. Drivers: `memory` (tests and a
 *           host that registers policies in process). A deployment binds the driver that reads the console-edited
 *           allow-list rows. No policy means deny: the gateway sends nothing for an unknown reference. A leaf file.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4: the allow-list is data); ADR 0142.
 */
import { Port } from "@stackra/contracts";

import type { EgressPolicy } from "#contracts/types/egress-policy.type";

/**
 * Loads egress policies.
 *
 * @example
 * const policy = await policies.policyFor("task_7");
 */
export abstract class EgressPolicySource extends Port {
  /** Type-only port key, so `DriverName<EgressPolicySource>` narrows to this port's drivers. */
  declare readonly "~key": "sandbox.EgressPolicySource";

  /** The policy of the task `reference` names, or `undefined` when it has none (then nothing is sent). */
  abstract policyFor(reference: string): Promise<EgressPolicy | undefined>;
}
