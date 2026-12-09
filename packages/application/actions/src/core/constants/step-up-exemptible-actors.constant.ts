/**
 * Stackra file contract:
 * Purpose: `STEP_UP_EXEMPTIBLE_ACTORS`, the machine caller kinds an action may list in `stepUpExemptActors`: a
 *          service, a tenant's API client and a verified inbound webhook.
 * Boundary: `Action({ stepUpExemptActors })` refuses any other kind. A user is measured by its token, an agent reaches a
 *           step-up only through a person's approval, and an anonymous caller has nobody to measure, so none of them
 *           can be exempted; a job and the system are never asked, so listing them would mean nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0406 (amendment of 2026-12-09, STA-3978).
 */
import { ActorKind } from "@stackra/contracts";

/**
 * The kinds `stepUpExemptActors` accepts.
 *
 * @example
 * STEP_UP_EXEMPTIBLE_ACTORS.includes(ActorKind.Service); // true
 */
export const STEP_UP_EXEMPTIBLE_ACTORS: readonly ActorKind[] = [
  ActorKind.Service,
  ActorKind.ApiClient,
  ActorKind.Webhook,
];
