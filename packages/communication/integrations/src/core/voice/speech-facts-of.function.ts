/**
 * Stackra file contract:
 * Purpose: `speechFactsOf(policy, usage)`, the server's facts for one speech session, read from the host's
 *          `SpeechPolicySource` for the session's verified actor and scope: the person is a minor by the shared rule
 *          (`treatedAsMinor`: identity says so, the strict mode, or an unknown age whenever `unknownAgeIsMinor` is set),
 *          plus the residency region and the zero-retention rule.
 * Boundary: internal to `SpeechService` (not exported from the package), so a host never builds facts: it binds the
 *           policy port and passes the actor the server authenticated. No caller-supplied minor answer exists.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0376 (decision 7).
 */
import { treatedAsMinor } from "@stackra/contracts";

import type { SpeechPolicySource } from "#contracts/voice/speech-policy-source.port";
import type { SpeechFacts } from "#core/voice/speech-facts.type";
import type { VoiceUsage } from "#core/voice/voice-usage.type";

/**
 * The facts of one speech session.
 *
 * @param policy - the host's speech policy.
 * @param usage - the session's billing record, with the verified actor and the scope that pays.
 * @returns the facts `SpeechService` enforces.
 * @example
 * const facts = await speechFactsOf(this.policy, session.usage);
 */
export async function speechFactsOf(
  policy: SpeechPolicySource,
  usage: VoiceUsage,
): Promise<SpeechFacts> {
  const [known, minors, region, zeroRetention] = await Promise.all([
    policy.minorStatus(usage.actor),
    policy.minors(usage.scopeId),
    policy.residency(usage.scopeId),
    policy.zeroRetention(usage.scopeId),
  ]);
  return { minor: treatedAsMinor(known, minors), region, zeroRetention } as SpeechFacts;
}
