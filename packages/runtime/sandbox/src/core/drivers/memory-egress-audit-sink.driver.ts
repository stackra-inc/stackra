/**
 * Stackra file contract:
 * Purpose: `MemoryEgressAuditSinkDriver`, the `memory` driver of `EgressAuditSink`: the entries in a list a test reads
 *          (`entries`), and a switch that makes the next writes fail (`failWrites`), to prove the audit fails closed.
 * Boundary: nothing survives the instance; never bound in production.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 4 and 8); ADR 0266 (memory drivers first).
 */
import { Driver } from "@stackra/container";

import { EgressAuditSink } from "#contracts/index";
import type { EgressAuditEntry } from "#contracts/index";

/**
 * The audit in memory.
 *
 * @example
 * const audit = new MemoryEgressAuditSinkDriver();
 * expect(audit.entries).toHaveLength(1);
 */
export class MemoryEgressAuditSinkDriver extends Driver(EgressAuditSink) {
  /** Every entry written, in order. */
  readonly entries: EgressAuditEntry[] = [];

  /** When true, every write rejects. */
  failing = false;

  /** Makes the following writes reject (`true`) or succeed again (`false`). */
  failWrites(failing = true): this {
    this.failing = failing;
    return this;
  }

  /** Implements `EgressAuditSink.write`, documented there. */
  async write(entry: EgressAuditEntry): Promise<void> {
    if (this.failing) throw new Error("the egress audit is failing on purpose");
    this.entries.push({ ...entry });
  }
}
