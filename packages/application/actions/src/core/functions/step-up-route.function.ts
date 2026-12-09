/**
 * Stackra file contract:
 * Purpose: `stepUpRoute(actor, exempt)`, how the pipeline meets an action's declared `stepUp` for one caller:
 *          `measure` the call's assurance (a user, or a machine acting for a user, measured by the user's forwarded
 *          token), `approval` (an agent: only a person's approval, whose approvers must reach the level, lets it
 *          run), `skip` (a job or the system, in-process with no credential, or a machine kind the action exempts),
 *          or `refuse` (any other caller: nobody stands behind it whose authentication could be measured).
 * Boundary: pure; reads only the verified actor, never input. `measure` with no assurance still fails, in
 *           `StepUpCheck`, so a service that forwards no user token is refused (fail closed).
 * Runtime: isomorphic
 * Governing contract: ADR 0406 (decision 3 as amended 2026-11-03, and its amendment of 2026-12-09, STA-3978); ADR 0360
 *                     (an agent's approvals); ADR 0209 (the forwarded user token).
 */
import { ActorKind } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";

import type { StepUpRoute } from "#core/types/step-up-route.type";

/** The in-process callers that carry no credential, so no step-up is asked of them. */
const IN_PROCESS: ReadonlySet<ActorKind> = new Set([ActorKind.Job, ActorKind.System]);

/** The agent kinds, whose step-up is a person's approval (ADR 0360). */
const AGENTS: ReadonlySet<ActorKind> = new Set([ActorKind.Agent, ActorKind.ExternalAgent]);

/**
 * The route of `actor`'s call to a `stepUp` action that exempts the machine kinds in `exempt`.
 *
 * @param actor - the verified caller.
 * @param exempt - the action's `stepUpExemptActors`.
 * @example
 * stepUpRoute({ kind: ActorKind.Service, id: "svc_1", onBehalfOf: user }, []); // "measure"
 * stepUpRoute({ kind: ActorKind.Service, id: "svc_1" }, []); // "refuse"
 */
export function stepUpRoute(actor: Actor, exempt: readonly ActorKind[]): StepUpRoute {
  if (actor.kind === ActorKind.User) return "measure";
  if (IN_PROCESS.has(actor.kind)) return "skip";
  if (AGENTS.has(actor.kind)) return "approval";
  if (exempt.includes(actor.kind)) return "skip";
  // a machine acting for a person is measured by that person's forwarded token; none forwarded fails the check
  return actor.onBehalfOf?.kind === ActorKind.User ? "measure" : "refuse";
}
