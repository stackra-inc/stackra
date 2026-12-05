/**
 * Stackra file contract:
 * Purpose: `SpeechPolicySource`, the port `SpeechService` reads a session's facts through, on the server: identity's
 *          answer whether the actor is a minor, the scope's minors mode, its data residency region and whether only a
 *          provider that keeps nothing may serve it.
 * Boundary: an abstract class that is its own token, key `integrations.SpeechPolicySource`. The host binds it over
 *           identity and the assistant's effective configuration; `SpeechService` calls it for every session with the
 *           verified actor of the request (`VoiceUsage.actor`, set by the server from the authenticated context), so no
 *           caller ever states the facts itself. An answer of `undefined` for the minor status means the age is
 *           unknown, and the minors mode then decides. A leaf file.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0376 (decisions 1 and 7); ADR 0294 (decision 16).
 */
import { Port } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";

/**
 * The server's speech policy, from the host.
 *
 * @example
 * export class OsSpeechPolicySourceDriver extends Driver(SpeechPolicySource) { … }
 */
export abstract class SpeechPolicySource extends Port {
  /** Type-only port key. */
  declare readonly "~key": "integrations.SpeechPolicySource";

  /** Identity's answer for the actor: `true` a minor, `false` an adult, `undefined` an unknown age (or no actor). */
  abstract minorStatus(actor: Actor | undefined): Promise<boolean | undefined>;

  /** The scope's minors mode and whether an unknown age counts as a minor. */
  abstract minors(scopeId: string | undefined): Promise<{
    readonly mode: "off" | "strict";
    readonly unknownAgeIsMinor: boolean;
  }>;

  /** The scope's data residency region (`eu`), or `undefined` when none is set (then no cloud provider serves). */
  abstract residency(scopeId: string | undefined): Promise<string | undefined>;

  /** Whether only a provider that keeps no audio or text may serve the scope. */
  abstract zeroRetention(scopeId: string | undefined): Promise<boolean>;
}
