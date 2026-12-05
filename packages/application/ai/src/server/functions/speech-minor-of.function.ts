/**
 * Stackra file contract:
 * Purpose: `speechMinorOf(policy, caller)`, whether the signed-in caller is handled as a minor for speech, by the same
 *          facts `SpeechService` builds (`speechFactsOf` in `@stackra/integrations`): the person is the human at the
 *          origin of the verified actor's delegation chain (`judgedPersonOf`); identity is asked only about that
 *          person; the rule is `treatedAsMinor` over the scope's minors mode from the same policy.
 * Boundary: pure over the host's policy. The caller is the one the server verified (cookie, ticket, `revalidate`),
 *           never a value the client sent. With no policy bound the age is unknown (`undefined`), and the
 *           configuration's `privacy.minors` decides in `publicConfigFor`. A rejection from identity propagates, so an
 *           outage never makes anyone an adult.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27; the amendments of 2026-12-05 for phase 3 and the joined
 *                     branches).
 */
import { judgedPersonOf, treatedAsMinor } from "@stackra/contracts";

import type { AssistantCaller } from "#server/types/assistant-caller.type";
import type { AssistantSpeechPolicy } from "#server/types/assistant-speech-policy.type";

/**
 * The caller's minor answer for speech.
 *
 * @param policy - the host's speech policy (its `SpeechPolicySource` binding), or `undefined` when none is bound.
 * @param caller - the verified caller.
 * @returns `true` or `false` by the shared minors rule, or `undefined` when no policy is bound.
 * @example
 * publicConfigFor(config, { minor: await speechMinorOf(options.speechPolicy, caller) });
 */
export async function speechMinorOf(
  policy: AssistantSpeechPolicy | undefined,
  caller: AssistantCaller,
): Promise<boolean | undefined> {
  if (policy === undefined) return undefined;
  // The person at the origin of the delegation chain; a chain that ends in a non-user has no age to ask about.
  const person = judgedPersonOf(caller.actor);
  const [known, minors] = await Promise.all([
    person === undefined ? Promise.resolve(undefined) : policy.minorStatus(person),
    policy.minors(caller.scope?.id),
  ]);
  return treatedAsMinor(known, minors);
}
