/**
 * Stackra file contract:
 * Purpose: `hashAuditLink`, the hash of one audit chain link, lowercase hex, over the previous link's hash, the
 *          sequence and the audit record's fields as canonical JSON: SHA-256 for an unkeyed link, HMAC-SHA-256 under the
 *          chain key (with its id bound in) for a keyed one (STA-3977 F1).
 * Boundary: internal to the package (`linkAuditEntry` and `findAuditChainBreak` share it, so building and verifying
 *           never drift). The digest is `chainDigest`, over `@stackra/support`'s canonical form, the one the access
 *           chain and the audit service use; an unkeyed link hashes exactly as before. Web Crypto only.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3: a hash chain; amendment of 2026-12-09: keyed); ADR 0416 (one canonical
 *                     form); STA-3977.
 */
import type { AuditRecord } from "#contracts/types/audit-record.type";
import { chainDigest } from "#core/functions/chain-digest.function";
import type { ChainKey } from "#core/types/chain-key.type";

/**
 * The hash of the link that puts `record` at `sequence` after the link whose hash is `previousHash`.
 *
 * @param record - the audit record; only its record fields are read.
 * @param sequence - the link's position in its chain.
 * @param previousHash - the hash of the link before it.
 * @param key - the chain key of a keyed link; absent for a plain SHA-256 link.
 * @returns 64 lowercase hex characters.
 */
export function hashAuditLink(
  record: AuditRecord,
  sequence: number,
  previousHash: string,
  key?: ChainKey,
): Promise<string> {
  return chainDigest(
    [
      previousHash,
      sequence,
      record.callId,
      record.key,
      record.permission,
      record.risk,
      record.effects,
      record.actor,
      record.scopeId,
      record.scopePath,
      record.originKind,
      record.originId,
      record.outcome,
      record.code,
      record.fields,
      record.at,
    ],
    key,
  );
}
