/**
 * Stackra file contract:
 * Purpose: `judgedPeopleOf(actor)`, every person a minors check asks identity about for an actor: each user in its
 *          delegation chain (the actor, then its `onBehalfOf` links to the origin), each once, nearest first.
 * Boundary: pure. `judgedMinorStatus` combines identity's answers for these people with the strictest rule, so a minor
 *           anywhere in the chain is never judged as an adult.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 27; the amendment of 2026-12-05 for the joined branches).
 */
import { ActorKind } from "#core/enums/actor-kind.enum";
import type { Actor } from "#core/types/actor.type";

/**
 * The users in `actor`'s delegation chain.
 *
 * @param actor - the verified actor of the call.
 * @returns each user in the chain once, nearest first; empty when the chain holds no user.
 * @example
 * judgedPeopleOf({ kind: ActorKind.Agent, id: "agt_1", onBehalfOf: child }); // [child]
 */
export function judgedPeopleOf(actor: Actor): readonly Actor[] {
  const people: Actor[] = [];
  for (let link: Actor | undefined = actor; link !== undefined; link = link.onBehalfOf)
    if (link.kind === ActorKind.User && !people.some((person) => person.id === link?.id))
      people.push(link);
  return people;
}
