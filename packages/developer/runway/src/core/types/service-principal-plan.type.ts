/**
 * Stackra file contract:
 * Purpose: `ServicePrincipalPlan`, what `servicePrincipalPlan` reads from the runways for one environment: each
 *          `service_principal` resource (`PlannedServicePrincipal`) and, per receiving member, the resources it accepts
 *          (its `uses`).
 * Boundary: a type only; plain data, no secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0493 (decision 1: `uses`); STA-3586.
 */
import type { PlannedServicePrincipal } from "#core/types/planned-service-principal.type";

/** What `runway principals` does for one environment. */
export interface ServicePrincipalPlan {
  /** The environment (`production`). */
  readonly environment: string;

  /** Every service principal, in resource-name order. */
  readonly principals: readonly PlannedServicePrincipal[];

  /** Per receiving member, the resources it accepts calls from, in its `uses` order. */
  readonly receivers: Readonly<Record<string, readonly string[]>>;
}
