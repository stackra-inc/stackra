/**
 * Stackra file contract:
 * Purpose: `WEBHOOK_ENDPOINT_DISABLED`, the audit event of an outbound receiver the queue disabled after its last retry
 *          (a tenant's integration stops receiving events, STA-3958), with a counter of the same name.
 * Boundary: a frozen definition; the entry it keys holds the receiver, the event and its type, never a body or a
 *           secret. Every event is written (no sampling by default).
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0224 (decision 3).
 */
import type { AuditEventDefinition } from "@stackra/actions";

/** An outbound webhook receiver disabled after its last retry. */
export const WEBHOOK_ENDPOINT_DISABLED: AuditEventDefinition = Object.freeze({
  name: "webhook.endpoint_disabled",
  key: "webhook.endpoint_disabled@1",
});
