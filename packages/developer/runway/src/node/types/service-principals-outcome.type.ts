/**
 * Stackra file contract:
 * Purpose: `ServicePrincipalsOutcome`, what `provisionServicePrincipals` answers: each principal's service account user
 *          id by resource name, and the `identity.service_principals` rows of each receiving member. Both are empty
 *          after a dry run.
 * Boundary: a type only; ids, keys and subjects, never a key file.
 * Runtime: node
 * Governing contract: ADR 0209 (decision 3); STA-3586.
 */
import type { ServicePrincipalRow } from "#core/types/service-principal-row.type";

/** What an applied `runway principals` run found. */
export interface ServicePrincipalsOutcome {
  /** Each principal's service account user id, by resource name; empty after a dry run. */
  readonly subjects: ReadonlyMap<string, string>;

  /** The rows of each receiving member; empty after a dry run. */
  readonly rows: Readonly<Record<string, readonly ServicePrincipalRow[]>>;
}
