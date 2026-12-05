/**
 * Stackra file contract:
 * Purpose: `speechFactsOf(input)`, the server's facts for a speech session: the person is a minor by the one shared
 *          rule (`treatedAsMinor`: identity says so, the strict mode, or an unknown age whenever `unknownAgeIsMinor`
 *          is set), plus the residency region and the zero-retention rule of the scope.
 * Boundary: pure and server-side. `minor` is identity's answer for the actor (`undefined` when the age is unknown),
 *           never the client's; the minors mode is the effective configuration's. The same rule decides the
 *           assistant's dictation (`voiceRulesFor`), so the client and the speech service cannot disagree.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0376 (decision 7).
 */
import { treatedAsMinor } from "@stackra/contracts";

import type { SpeechFacts } from "#core/voice/speech-facts.type";

/**
 * The facts of one speech session.
 *
 * @param input - identity's minor answer for the actor, the minors mode, the residency region and the retention rule.
 * @returns the facts `SpeechService` enforces.
 * @example
 * speechFactsOf({ minor: undefined, minors: config.server.privacy.minors, region: "eu", zeroRetention: true });
 */
export function speechFactsOf(input: {
  readonly minor: boolean | undefined;
  readonly minors: { readonly mode: "off" | "strict"; readonly unknownAgeIsMinor: boolean };
  readonly region: string | undefined;
  readonly zeroRetention: boolean;
}): SpeechFacts {
  return {
    minor: treatedAsMinor(input.minor, input.minors),
    region: input.region,
    zeroRetention: input.zeroRetention,
  };
}
