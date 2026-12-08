/**
 * Stackra file contract:
 * Purpose: `MemoryEgressPolicySourceDriver`, the `memory` driver of `EgressPolicySource` and the default: policies a host
 *          registers in process by reference (`register`, `remove`). None registered means every request is denied.
 * Boundary: nothing survives the instance. A deployment that edits allow-lists in the console binds a driver reading
 *           those rows; this one serves tests and a host that builds each task's policy itself when it starts the task.
 *           The policy is copied in and out, so a caller cannot change a registered one in place.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4); ADR 0266 (memory drivers first).
 */
import { Driver } from "@stackra/container";

import { EgressPolicySource } from "#contracts/index";
import type { EgressPolicy } from "#contracts/index";

/** A deep copy of `policy`. */
const copy = (policy: EgressPolicy): EgressPolicy => ({
  ...policy,
  allow: [...policy.allow],
  credentials: policy.credentials.map((credential) => ({ ...credential })),
});

/**
 * Policies in memory.
 *
 * @example
 * policies.register("task_7", { scopeId: "ten_42", taskId: "task_7", actor: "agent_build", allow: ["registry.npmjs.org"], credentials: [] });
 */
export class MemoryEgressPolicySourceDriver extends Driver(EgressPolicySource) {
  /** The registered policies by reference. */
  private readonly policies = new Map<string, EgressPolicy>();

  /** Registers `policy` under `reference`, replacing one already there. */
  register(reference: string, policy: EgressPolicy): this {
    this.policies.set(reference, copy(policy));
    return this;
  }

  /** Removes the policy under `reference`; its next request is denied. */
  remove(reference: string): this {
    this.policies.delete(reference);
    return this;
  }

  /** Implements `EgressPolicySource.policyFor`, documented there. */
  async policyFor(reference: string): Promise<EgressPolicy | undefined> {
    const policy = this.policies.get(reference);
    return policy === undefined ? undefined : copy(policy);
  }
}
