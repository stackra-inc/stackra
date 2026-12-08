/**
 * Stackra file contract:
 * Purpose: `LogEgressAuditSinkDriver`, the `log` driver of `EgressAuditSink` and the default: each entry is one structured
 *          `sandbox_egress` line at info level through the `Logger` port, which the platform's log pipeline keeps for
 *          the audit retention.
 * Boundary: writes the entry's fields as they are; the entry holds no body, query, header or credential, so the line
 *           holds none either. Web-standard, so it runs on every target.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 4 and 8); ADR 0184 (telemetry and logs); ADR 0231 (snake_case events).
 */
import { Driver } from "@stackra/container";
import type { Logger } from "@stackra/contracts";

import { EgressAuditSink } from "#contracts/index";
import type { EgressAuditEntry } from "#contracts/index";
import { SANDBOX_EGRESS_EVENT } from "#core/constants/sandbox-egress-event.constant";

/**
 * The audit as log lines.
 *
 * @example
 * // runway.yaml: config.sandbox.audit = log (the default)
 */
export class LogEgressAuditSinkDriver extends Driver(EgressAuditSink) {
  /** Where the lines go. */
  private readonly logger: Logger;

  /**
   * @param logger - the structured logger.
   */
  constructor(logger: Logger) {
    super();
    this.logger = logger;
  }

  /** Implements `EgressAuditSink.write`, documented there. */
  async write(entry: EgressAuditEntry): Promise<void> {
    this.logger.info(SANDBOX_EGRESS_EVENT, { ...entry });
  }
}
