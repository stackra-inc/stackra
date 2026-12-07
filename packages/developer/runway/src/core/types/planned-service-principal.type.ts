/**
 * Stackra file contract:
 * Purpose: `PlannedServicePrincipal`, one `service_principal` resource as `servicePrincipalPlan` reads it for one
 *          environment: its key, id and tenant, its service account's user name and, for one this repository calls
 *          with, the calling member, its Worker and the secret its key file goes into.
 * Boundary: a type only; plain data, no secret. Nothing in it has been looked up or created yet.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0542 (decision 8: Worker secrets); STA-3586.
 */

/** One service principal of the plan. */
export interface PlannedServicePrincipal {
  /** The resource name in the root runway (`pay-payments`). */
  readonly resource: string;

  /** The calling service, `<product>.<member>`. */
  readonly key: string;

  /** Its public id (`svc_` and 26 characters). */
  readonly id: string;

  /** The tenant it is bound to, if any. */
  readonly scopeId?: string;

  /** Its service account's user name at the identity provider, one per environment. */
  readonly account: string;

  /**
   * Set when a member of this repository calls with the principal: Runway creates its account and writes its key
   * file into that member's Worker. Absent when another repository owns the caller.
   */
  readonly caller?: {
    /** The member key (`payments`). */
    readonly member: string;
    /** Its Worker's name in this environment (`payments-production`). */
    readonly worker: string;
    /** The secret the key file is written into (`IDENTITY_SERVICE_ACCOUNT_KEY` by default). */
    readonly secret: string;
  };
}
