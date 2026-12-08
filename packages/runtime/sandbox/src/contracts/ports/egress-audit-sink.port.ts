/**
 * Stackra file contract:
 * Purpose: the `EgressAuditSink` port: where the egress gateway writes its one access-log entry per request.
 * Boundary: an abstract class that is its own token, keyed `sandbox.EgressAuditSink`. Drivers: `log` (the default: one
 *           structured `sandbox_egress` line through the `Logger` port, which the platform's log pipeline keeps),
 *           `memory` (tests). An entry holds no body, query, header or credential. A leaf file.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 4 and 8); ADR 0184 (logs); ADR 0142.
 */
import { Port } from "@stackra/contracts";

import type { EgressAuditEntry } from "#contracts/types/egress-audit-entry.type";

/**
 * Keeps the egress audit.
 *
 * @example
 * await audit.write(entry);
 */
export abstract class EgressAuditSink extends Port {
  /** Type-only port key, so `DriverName<EgressAuditSink>` narrows to this port's drivers. */
  declare readonly "~key": "sandbox.EgressAuditSink";

  /** Writes one entry. */
  abstract write(entry: EgressAuditEntry): Promise<void>;
}
