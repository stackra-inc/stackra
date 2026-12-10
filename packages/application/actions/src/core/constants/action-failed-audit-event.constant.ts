/**
 * Stackra file contract:
 * Purpose: `ACTION_FAILED_AUDIT_EVENT`, the audit event of an action call that ended in an internal failure (an error
 *          that is not a refusal, STA-3958): the pipeline writes its entry with outcome `failed` and code `internal`,
 *          and counts it on `action.failed` labelled by the action's key.
 * Boundary: a frozen definition. The entry keeps the call's own key (the action is what failed); this definition
 *           names the counter and the sample rate. The error's message never reaches the entry: only its class name.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958: every action is audited, including one
 *                     that failed); ADR 0136 (decision 5).
 */
import type { AuditEventDefinition } from "#core/types/audit-event-definition.type";

/** An action call that failed internally. */
export const ACTION_FAILED_AUDIT_EVENT: AuditEventDefinition = Object.freeze({
  name: "action.failed",
  key: "action.failed@1",
});
