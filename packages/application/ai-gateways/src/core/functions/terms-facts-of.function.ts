/**
 * Stackra file contract:
 * Purpose: `termsFactsOf(input)`, a call's terms facts resolved on the server: whether the person at the end of the
 *          actor's on-behalf-of chain is handled as a minor, by the one minors rule the assistant's dictation rules and
 *          the speech service share (`treatedAsMinor` in `@stackra/contracts`: identity says so, in every mode;
 *          everyone in the strict mode; an unknown age whenever `unknownAgeIsMinor` is set, in the off mode too); the
 *          data class and the zero-retention rule are the scope's.
 * Boundary: over the host's answers only; never reads a client value. With the host's `policy` (the
 *           `SpeechPolicySource` binding `SpeechService` and the assistant server read) its minors mode and identity
 *           answers decide, so speech, dictation and model routing read one source; without one, the configuration's
 *           `minors` and the host's `isMinor` (none: every age unknown). An identity rejection propagates. Identity is read with `judgedMinorStatus`,
 *           shared with `speechFactsOf` and the assistant server: asked about every user in the chain, a minor anywhere
 *           wins, and a chain that ends in a non-user (an agent with no person behind it, a service, a job) or holds a
 *           person of unknown age is an unknown age.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29; the amendments of 2026-12-05 for phase 3 and the joined
 *                     branches).
 */
import { judgedMinorStatus, judgedPeopleOf, treatedAsMinor } from "@stackra/contracts";

import type { TermsFacts } from "#core/types/terms-facts.type";
import type { TermsFactsInput } from "#core/types/terms-facts-input.type";

/**
 * The call's terms facts.
 *
 * @example
 * const facts = await termsFactsOf({ actor, scope, policy, minors: config.server.privacy.minors, dataClassOf, zeroRetentionFor });
 */
export async function termsFactsOf(input: TermsFactsInput): Promise<TermsFacts> {
  const { policy } = input;
  let known: boolean | undefined;
  let minors = input.minors;
  if (policy === undefined) {
    // No policy bound: the configuration's minors mode and the host's own identity answer (none: an unknown age).
    known = judgedMinorStatus(input.actor, (person) => input.isMinor?.(person));
  } else {
    // The policy `SpeechService` and the assistant server read: its minors mode and identity's answers decide.
    const [answers, policyMinors] = await Promise.all([
      Promise.all(
        judgedPeopleOf(input.actor).map(
          async (person) => [person.id, await policy.minorStatus(person)] as const,
        ),
      ),
      policy.minors(input.scope?.id),
    ]);
    const answered = new Map(answers);
    known = judgedMinorStatus(input.actor, (person) => answered.get(person.id));
    minors = policyMinors;
  }
  const minor = treatedAsMinor(known, minors);
  return {
    dataClass: input.dataClassOf(input.scope),
    zeroRetention: input.zeroRetentionFor(input.scope),
    minor,
  };
}
