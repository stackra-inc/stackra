/**
 * Stackra file contract:
 * Purpose: `speechFactsOf(policy, actor, scopeId)`, the server's facts for one speech session, read from the host's
 *          `SpeechPolicySource` for the person at the origin of the verified actor's delegation chain
 *          (`judgedPersonOf`, shared with the assistant server and the model gateways) and the scope: the person is a minor by the shared rule (`treatedAsMinor`: identity says so, the
 *          strict mode, or an unknown age whenever `unknownAgeIsMinor` is set), plus the residency region and the
 *          zero-retention rule.
 * Boundary: internal to `SpeechService` (not exported from the package). The actor comes from the action pipeline's
 *           `RequestContext`, never from a caller. A subject that is not a user (an agent with no person behind it,
 *           a job, an anonymous visitor) or no actor at all is an unknown age: identity is not asked.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0376 (decision 7).
 */
import { judgedPersonOf, treatedAsMinor } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";

import type { SpeechPolicySource } from "#contracts/voice/speech-policy-source.port";
import type { SpeechFacts } from "#core/voice/speech-facts.type";

/**
 * The facts of one speech session.
 *
 * @param policy - the host's speech policy.
 * @param actor - the verified actor of the running call, or `undefined` outside the action pipeline.
 * @param scopeId - the scope whose residency, retention and minors mode apply (the call's own scope).
 * @returns the facts `SpeechService` enforces.
 * @example
 * const facts = await speechFactsOf(this.policy, call?.actor, call === undefined ? usage.scopeId : call.scopeId);
 */
export async function speechFactsOf(
  policy: SpeechPolicySource,
  actor: Actor | undefined,
  scopeId: string | undefined,
): Promise<SpeechFacts> {
  // The person at the origin of the delegation chain; a chain that ends in a non-user has no age to ask about.
  const person = actor === undefined ? undefined : judgedPersonOf(actor);
  const [known, minors, region, zeroRetention] = await Promise.all([
    person === undefined ? Promise.resolve(undefined) : policy.minorStatus(person),
    policy.minors(scopeId),
    policy.residency(scopeId),
    policy.zeroRetention(scopeId),
  ]);
  return { minor: treatedAsMinor(known, minors), region, zeroRetention } as SpeechFacts;
}
