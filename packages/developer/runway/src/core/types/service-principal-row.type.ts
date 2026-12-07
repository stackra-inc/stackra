/**
 * Stackra file contract:
 * Purpose: `ServicePrincipalRow`, one row a receiving member's `identity.service_principals.principals` lists: the
 *          caller's token subject (its service account's user id), its `svc_` public id, its `<product>.<member>` key
 *          and, for a tenant-bound caller, its tenant. The shape of `@stackra/identity`'s `ConfiguredServicePrincipal`,
 *          restated here because Runway does not depend on identity.
 * Boundary: a type only; `servicePrincipalRowsOf` builds the rows, `runway principals --write` puts them in each
 *           receiving member's `runway.yaml`. It holds no secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0135 (public ids); STA-3565; STA-3586.
 */

/** One accepted service principal, as configuration lists it. */
export interface ServicePrincipalRow {
  /** The caller's token subject: its service account's user id. */
  readonly subject: string;

  /** The caller's public id (`svc_` and 26 characters). */
  readonly id: string;

  /** The calling service, `<product>.<member>`. */
  readonly key: string;

  /** The tenant a tenant-bound caller belongs to; absent for a platform principal. */
  readonly scopeId?: string;
}
