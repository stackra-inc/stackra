/**
 * Stackra file contract:
 * Purpose: `AuditChainBrokenError`, the refusal `VerifyAuditChainsAction` throws when a tenant's access chain or audit
 *          chain fails verification: a link's digest does not match its content, a link does not follow the one before
 *          it, a keyed link names a key this process does not hold, or a plain link follows a keyed one (STA-3977 F1).
 * Boundary: kind `Internal` (HTTP 500), not retryable: a break is evidence of tampering or of a lost key, and the job
 *           must fail (and alert) until a person looks. Its details name the chain and the first broken sequence, never
 *           a row's content, a key or a key id.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3: a broken chain fails verification; amendment of 2026-12-09: scheduled
 *                     verification); ADR 0140 (envelope and kinds); ADR 0328 (built with `create`); STA-3977.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Not retryable: find the cause (an edited or deleted row, a removed previous key) before the job runs again.
 *
 * @example
 * throw AuditChainBrokenError.create({ chain: "audit", sequence: 42 });
 */
export class AuditChainBrokenError extends Refusal({
  kind: ErrorKind.Internal,
  retryable: false,
}) {
  /** Which chain broke: `access` (read records) or `audit` (write audit). */
  chain!: "access" | "audit";

  /** The sequence of the first broken link. */
  sequence!: number;
}
