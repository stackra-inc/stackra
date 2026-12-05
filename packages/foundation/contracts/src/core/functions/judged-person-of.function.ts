/**
 * Stackra file contract:
 * Purpose: `judgedPersonOf(actor)`, the person a minors check judges for an actor: the human at the origin of its
 *          delegation chain (the actor's `onBehalfOf`, walked to the end), or `undefined` when the chain ends in a
 *          non-user (an agent with no person behind it, a service, a job, an anonymous visitor).
 * Boundary: pure. `judgedMinorStatus` uses it for the origin of the chain and also asks about every other user in it
 *           (`judgedPeopleOf`), so a minor anywhere in the chain wins; the assistant server, the speech service and the
 *           model gateways all read minors through `judgedMinorStatus`. No person is an unknown age, which
 *           `treatedAsMinor` counts as a minor whenever `unknownAgeIsMinor` is set.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 27; the amendment of 2026-12-05 for the joined branches).
 */
import { ActorKind } from "#core/enums/actor-kind.enum";
import type { Actor } from "#core/types/actor.type";

/**
 * The person judged for `actor`.
 *
 * @param actor - the verified actor of the call.
 * @returns the user at the origin of the chain, or `undefined` when the chain ends in a non-user.
 * @example
 * judgedPersonOf({ kind: ActorKind.Agent, id: "agt_1", onBehalfOf: child }); // child
 */
export function judgedPersonOf(actor: Actor): Actor | undefined {
  let origin = actor;
  while (origin.onBehalfOf !== undefined) origin = origin.onBehalfOf;
  return origin.kind === ActorKind.User ? origin : undefined;
}
