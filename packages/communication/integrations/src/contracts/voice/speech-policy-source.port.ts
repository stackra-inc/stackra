/**
 * Stackra file contract:
 * Purpose: `SpeechPolicySource`, the port `SpeechService` reads a session's facts through, on the server: identity's
 *          answer whether the actor is a minor, the scope's minors mode, its data residency region and whether only a
 *          provider that keeps nothing may serve it.
 * Boundary: an abstract class that is its own token, key `integrations.SpeechPolicySource`. The host binds it over
 *           identity and the assistant's effective configuration (until it does, `DeviceOnlySpeechPolicyDriver`
 *           serves no one); `checkSpeechPolicy` in `./testing` proves a host's driver. `SpeechService` reads the actor
 *           from the action pipeline's verified `RequestContext`, never from its caller, and judges the person at the
 *           origin of its delegation chain (`judgedPersonOf` from `@stackra/contracts`: `onBehalfOf` walked to the
 *           end). It calls `minorStatus` only with that person, a user actor; a chain that ends in a non-user (an
 *           agent alone, a service, a job, an anonymous visitor), and a call outside the pipeline, are an unknown age, and the minors mode then decides (a minor
 *           whenever `unknownAgeIsMinor` is set). A leaf file.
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

  /** Identity's answer for the person (always a user actor): `true` a minor, `false` an adult, `undefined` unknown. */
  abstract minorStatus(person: Actor): Promise<boolean | undefined>;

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
