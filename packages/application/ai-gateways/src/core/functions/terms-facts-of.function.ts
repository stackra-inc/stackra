/**
 * Stackra file contract:
 * Purpose: `termsFactsOf(input)`, a call's terms facts resolved on the server: the human at the end of the actor's
 *          on-behalf-of chain is a minor when identity says so, or, in the strict minors mode, when the age is unknown
 *          and unknown ages count as minors; the data class and the zero-retention rule are the scope's.
 * Boundary: pure over the host's answers; never reads a client value.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29).
 */
import type { Actor } from "@stackra/contracts";

import type { TermsFacts } from "#core/types/terms-facts.type";
import type { TermsFactsInput } from "#core/types/terms-facts-input.type";

/** The human a principal acts for. */
function humanOf(actor: Actor): Actor {
  let link = actor;
  while (link.onBehalfOf !== undefined) link = link.onBehalfOf;
  return link;
}

/**
 * The call's terms facts.
 *
 * @example
 * const facts = termsFactsOf({ actor, scope, minors: config.server.privacy.minors, isMinor, dataClassOf, zeroRetentionFor });
 */
export function termsFactsOf(input: TermsFactsInput): TermsFacts {
  const known = input.isMinor(humanOf(input.actor));
  const minor =
    known === true ||
    (known === undefined && input.minors.mode === "strict" && input.minors.unknownAgeIsMinor);
  return {
    dataClass: input.dataClassOf(input.scope),
    zeroRetention: input.zeroRetentionFor(input.scope),
    minor,
  };
}
