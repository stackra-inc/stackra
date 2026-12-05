/**
 * Stackra file contract:
 * Purpose: `treatedAsMinor(known, minors)`, whether a person is handled as a minor: when identity says so, in every
 *          minors mode; everyone in the strict mode; and a person of unknown age whenever `unknownAgeIsMinor` is set,
 *          in the off mode too (the default treats an unknown age as a minor).
 * Boundary: pure; `known` is identity's answer (`true`, `false`, or `undefined` for an unknown age), never the client's.
 *           The one rule the assistant's dictation rules (`voiceRulesFor`), the speech service's facts
 *           (`speechFactsOf`) and the model gateways' terms facts share, so they cannot disagree.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 27; the owner's answer 5: dictation runs on the device only for minors).
 */

/**
 * Whether the person is handled as a minor.
 *
 * @param known - identity's answer: `true`, `false`, or `undefined` when the age is unknown.
 * @param minors - the configuration's minors mode and whether an unknown age counts as a minor.
 * @returns true when every minor rule applies.
 * @example
 * treatedAsMinor(undefined, { mode: "off", unknownAgeIsMinor: true }); // true
 */
export function treatedAsMinor(
  known: boolean | undefined,
  minors: { readonly mode: "off" | "strict"; readonly unknownAgeIsMinor: boolean },
): boolean {
  return (
    known === true || minors.mode === "strict" || (known === undefined && minors.unknownAgeIsMinor)
  );
}
