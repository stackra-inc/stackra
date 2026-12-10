/**
 * Stackra file contract:
 * Purpose: `WEBHOOK_SIGNATURE_REJECTED`, the audit event of an inbound webhook whose signature, id or timestamp did not
 *          verify (a forged or replayed delivery is a security event, STA-3958), with a counter of the same name.
 * Boundary: a frozen definition; the entry it keys holds the Integration, the connection and the scheme, never a body,
 *           a signature or a secret. Every event is written (no sampling by default); `AuditConfig.sampling` may lower
 *           it.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0308 (rule 15).
 */
import type { AuditEventDefinition } from "@stackra/actions";

/** An inbound webhook refused at verification. */
export const WEBHOOK_SIGNATURE_REJECTED: AuditEventDefinition = Object.freeze({
  name: "webhook.signature_rejected",
  key: "webhook.signature_rejected@1",
});
