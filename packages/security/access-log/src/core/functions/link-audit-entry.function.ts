/**
 * Stackra file contract:
 * Purpose: `linkAuditEntry`, the next link of an audit chain: the `AuditEntry` of @stackra/actions flattened to an
 *          `AuditRecord`, with the sequence after `previous`, the hash of `previous` and its own hash.
 * Boundary: a pure function over Web Crypto; it reads no store, so the driver that calls it owns the head it passes.
 *           The first link of a chain follows 64 zeros. Absent optional fields become `null`, so the row and the hash
 *           agree. With a chain key the link is signed (HMAC-SHA-256) and carries the key's id; without one it is a
 *           plain SHA-256 link with a null key id (dev and test; STA-3977 F1).
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3: a hash chain per tenant, keyed by the amendment of 2026-12-09); ADR 0136
 *                     (decision 5); ADR 0465 (decision 4); STA-3977.
 */
import type { AuditEntry } from "@stackra/actions/contracts";

import type { AuditLink } from "#contracts/types/audit-link.type";
import type { AuditRecord } from "#contracts/types/audit-record.type";
import { hashAuditLink } from "#core/functions/hash-audit-link.function";
import type { ChainKey } from "#core/types/chain-key.type";

/** The `previousHash` of a chain's first link. */
const GENESIS_HASH = "0".repeat(64);

/**
 * Chains `entry` after `previous`, or starts a chain.
 *
 * @param entry - the pipeline's audit entry.
 * @param previous - the chain's newest link; absent for a new chain.
 * @param key - the chain key that signs the link; absent for a plain SHA-256 link.
 * @returns the link to store.
 * @example
 * const link = await linkAuditEntry(entry, head ?? undefined, ring.current);
 */
export async function linkAuditEntry(
  entry: AuditEntry,
  previous?: Pick<AuditLink, "sequence" | "hash">,
  key?: ChainKey,
): Promise<AuditLink> {
  const { call } = entry;
  const record: AuditRecord = {
    callId: call.callId,
    key: call.key,
    permission: call.permission ?? null,
    risk: call.risk ?? null,
    effects: [...(call.effects ?? [])],
    actor: call.actor,
    scopeId: call.scope?.id ?? null,
    scopePath: call.scope?.path ?? null,
    originKind: call.origin?.kind ?? null,
    originId: call.origin?.id ?? null,
    outcome: entry.outcome,
    code: entry.code ?? null,
    fields: { ...entry.fields },
    at: entry.at,
  };
  const sequence = (previous?.sequence ?? 0) + 1;
  const previousHash = previous?.hash ?? GENESIS_HASH;
  return {
    ...record,
    sequence,
    previousHash,
    hash: await hashAuditLink(record, sequence, previousHash, key),
    keyId: key?.id ?? null,
  };
}
