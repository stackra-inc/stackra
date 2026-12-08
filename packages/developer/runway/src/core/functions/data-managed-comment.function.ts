/**
 * Stackra file contract:
 * Purpose: `dataManagedComment`, the `managed-by: runway <resource> (<environment>)` comment Runway writes on every
 *          database and role it creates (ADR 0544 decision 8).
 * Boundary: pure; names only.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 6; proposed, STA-3616).
 */
import { DATA_MANAGED_PREFIX } from "#core/constants/data-managed-prefix.constant";

/**
 * The comment of an object Runway manages.
 *
 * @example
 * dataManagedComment("main-db", "production"); // "managed-by: runway main-db (production)"
 */
export function dataManagedComment(resource: string, environment: string): string {
  return `${DATA_MANAGED_PREFIX}${resource} (${environment})`;
}
