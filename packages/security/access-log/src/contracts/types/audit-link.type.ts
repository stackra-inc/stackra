/**
 * Stackra file contract:
 * Purpose: `AuditLink`, one stored audit record with its place in its tenant's hash chain: sequence, the hash of the
 *          link before it and its own hash, so a changed, removed or reordered record breaks verification.
 * Boundary: a type in the leaf entry. The audit chain is its own chain, apart from the access-log chain (two tables,
 *           two heads), but built and verified the same way: `linkAuditEntry` builds a link, `findAuditChainBreak`
 *           checks a run.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3: tamper evidence by a hash chain, keyed by the amendment of 2026-12-09;
 *                     STA-3977); ADR 0465 (decision 4).
 */
import type { AuditRecord } from "#contracts/types/audit-record.type";

/** An audit record as stored, chained. */
export interface AuditLink extends AuditRecord {
  /** The link's position in its chain, from 1, with no gaps. */
  readonly sequence: number;

  /** The `hash` of the link before it; 64 zeros for the first link of a chain. */
  readonly previousHash: string;

  /**
   * The digest, lowercase hex, of `previousHash`, `sequence` and the record as canonical JSON: SHA-256 for an unkeyed
   * link, HMAC-SHA-256 under the chain key named by `keyId` for a keyed one.
   */
  readonly hash: string;

  /**
   * The id of the chain key that signed the link (`k` and 16 hex characters), or null (or absent) for a plain SHA-256
   * link written before a key was configured, or in dev and test (STA-3977 F1). Once a chain has a keyed link, every
   * later link must be keyed: a plain link after a keyed one fails verification, so a key cannot be dropped silently.
   */
  readonly keyId?: string | null;
}
