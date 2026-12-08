/**
 * Stackra file contract:
 * Purpose: `isDataManaged`, whether a live comment marks an object Runway manages, the check before any revoke,
 *          rotation or drop (ADR 0544 decision 8).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 6; proposed, STA-3616).
 */
import { DATA_MANAGED_PREFIX } from "#core/constants/data-managed-prefix.constant";

/**
 * True when `comment` is one Runway wrote (a rotation may append `; rotated <time>` to it).
 *
 * @example
 * isDataManaged("managed-by: runway main-db (production); rotated 2026-12-08T03:00:00.000Z"); // true
 */
export function isDataManaged(comment: string | null | undefined): boolean {
  return typeof comment === "string" && comment.startsWith(DATA_MANAGED_PREFIX);
}
