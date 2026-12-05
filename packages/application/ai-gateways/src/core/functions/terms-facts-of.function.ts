/**
 * Stackra file contract:
 * Purpose: `termsFactsOf(input)`, a call's terms facts resolved on the server: whether the person at the end of the
 *          actor's on-behalf-of chain is handled as a minor, by the one minors rule the assistant's dictation rules and
 *          the speech service share (`treatedAsMinor` in `@stackra/contracts`: identity says so, in every mode;
 *          everyone in the strict mode; an unknown age whenever `unknownAgeIsMinor` is set, in the off mode too); the
 *          data class and the zero-retention rule are the scope's.
 * Boundary: pure over the host's answers; never reads a client value. Identity is read with `judgedMinorStatus`,
 *           shared with `speechFactsOf` and the assistant server: asked about every user in the chain, a minor anywhere
 *           wins, and a chain that ends in a non-user (an agent with no person behind it, a service, a job) or holds a
 *           person of unknown age is an unknown age.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29; the amendments of 2026-12-05 for phase 3 and the joined
 *                     branches).
 */
import { judgedMinorStatus, treatedAsMinor } from "@stackra/contracts";

import type { TermsFacts } from "#core/types/terms-facts.type";
import type { TermsFactsInput } from "#core/types/terms-facts-input.type";

/**
 * The call's terms facts.
 *
 * @example
 * const facts = termsFactsOf({ actor, scope, minors: config.server.privacy.minors, isMinor, dataClassOf, zeroRetentionFor });
 */
export function termsFactsOf(input: TermsFactsInput): TermsFacts {
  const known = judgedMinorStatus(input.actor, input.isMinor);
  const minor = treatedAsMinor(known, input.minors);
  return {
    dataClass: input.dataClassOf(input.scope),
    zeroRetention: input.zeroRetentionFor(input.scope),
    minor,
  };
}
