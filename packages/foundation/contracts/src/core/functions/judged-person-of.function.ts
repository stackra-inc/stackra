/**
 * Stackra file contract:
 * Purpose: `judgedPersonOf(actor)`, the person a minors check judges for an actor: the human at the origin of its
 *          delegation chain (the actor's `onBehalfOf`, walked to the end), or `undefined` when the chain ends in a
 *          non-user (an agent with no person behind it, a service, a job, an anonymous visitor).
 * Boundary: pure. The one choice of person the assistant server (`speechMinorOf`), the speech service
 *           (`speechFactsOf`) and the model gateways (`termsFactsOf`) share, so they always judge the same person; ask
 *           identity only about the person it returns. No person is an unknown age, which `treatedAsMinor` counts as a
 *           minor whenever `unknownAgeIsMinor` is set.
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
