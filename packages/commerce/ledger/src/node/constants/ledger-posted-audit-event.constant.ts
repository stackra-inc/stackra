/**
 * Stackra file contract:
 * Purpose: `LEDGER_POSTED`, the audit event of every journal write that changed a ledger (STA-3958): a balanced
 *          posting, a single entry, and a set of reversals. The entry joins its tenant's hash chain through the
 *          `AuditTrail` (`postgres`: the next link of the tenant's chain; `outbox`: an event in the outbox), written in
 *          the caller's transaction, so a posting never commits without its evidence (ADR 0212 decisions 3 and 4).
 * Boundary: a frozen definition. The entry keeps the entry model, the references, accounts, kinds and amounts of the
 *           lines; never a member's or customer's details beyond the account id the caller chose. Every write is
 *           recorded (no sampling by default); money events are kept seven years (ADR 0212 decision 6).
 * Runtime: node
 * Governing contract: ADR 0212 (decisions 1, 3, 4 and 6, as amended 9 Dec 2026 by STA-3958); ADR 0220.
 */
import type { AuditEventDefinition } from "@stackra/actions";

/** A journal write that changed a ledger. */
export const LEDGER_POSTED: AuditEventDefinition = Object.freeze({
  name: "ledger.posted",
  key: "ledger.posted@1",
});
