/**
 * Stackra file contract:
 * Purpose: `sameShareTerms(a, b)`, whether two versions of a cross-tenant share carry the same fields fixed at proposal:
 *          the id, the two tenants, the source record, the item kinds with their terms, whether it crosses regions,
 *          and when it was proposed.
 * Boundary: pure. Records and terms compare by value, keys in any order, because a `jsonb` column gives its keys back
 *           in its own order. The state (status, target, the change time, who revoked) is not compared: it is what a
 *           transition changes.
 * Runtime: node
 * Governing contract: ADR 0343 (decisions 1 and 5); ADR 0541 (second slice).
 */
import type { TenantShare } from "#core/types/tenant-share.type";

/** Whether `a` and `b` are equal JSON values: arrays item by item, objects key by key in any order. */
function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => sameValue(item, b[index]))
    );
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return a === b;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && sameValue(left[key], right[key]))
  );
}

/**
 * Whether `a` and `b` carry the same fields fixed at proposal.
 *
 * @example
 * sameShareTerms(stored, { ...stored, status: "active" }); // true
 * sameShareTerms(stored, { ...stored, items: {} }); // false
 */
export function sameShareTerms(a: TenantShare, b: TenantShare): boolean {
  return (
    a.id === b.id &&
    a.proposer === b.proposer &&
    a.receiver === b.receiver &&
    a.crossRegion === b.crossRegion &&
    a.proposedAt.getTime() === b.proposedAt.getTime() &&
    sameValue(a.source, b.source) &&
    sameValue(a.items, b.items)
  );
}
