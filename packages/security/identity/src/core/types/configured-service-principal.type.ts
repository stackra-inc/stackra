/**
 * Stackra file contract:
 * Purpose: `ConfiguredServicePrincipal`, one row of `ServicePrincipalsConfig.principals`: the token subject a principal
 *          is found by (the `sub` of the calling service's ZITADEL service account, its machine user id), and the
 *          `ServicePrincipal` it answers (its `svc_` id, its `<product>.<member>` key and the tenant it is bound to, if
 *          any), as the plain strings configuration holds.
 * Boundary: a type only. Runway renders the rows per receiving service from the principals the OS provisions; the
 *           shipped schema checks each id's public-id form, and the config-backed `ServicePrincipals` driver answers the
 *           row's principal part, never the subject.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3: service-to-service calls); ADR 0135 (public ids); STA-2558; STA-3565.
 */

/** One service principal as configuration lists it. */
export interface ConfiguredServicePrincipal {
  /** The token subject (`sub`) the principal is found by: its ZITADEL service account's user id. */
  readonly subject: string;

  /** The principal's public id (`svc_` and 26 characters). */
  readonly id: string;

  /** The calling service, `<product>.<member>` (`ship.shipping`). */
  readonly key: string;

  /**
   * The tenant the principal is bound to (a public id); absent for a platform principal. `undefined` is allowed as well,
   * since the shipped schema's optional field parses to `string | undefined` and `@Field` checks the two agree.
   */
  readonly scopeId?: string | undefined;
}
