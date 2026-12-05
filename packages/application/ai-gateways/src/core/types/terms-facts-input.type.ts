/**
 * Stackra file contract:
 * Purpose: `TermsFactsInput`, what `termsFactsOf` resolves a call's terms facts from: the session's actor and scope,
 *          the host's speech policy (the one minors source) or, without it, the configuration's minors mode and the
 *          person's minor status from identity, and the scope's data class and whether its data must not be retained.
 * Boundary: a type only; every answer comes from the host's identity, scope and configuration, never from a client.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27, 29 and 31).
 */
import type { AssistantSpeechPolicy } from "@stackra/ai/server";
import type { Actor, ScopeRef } from "@stackra/contracts";

/** The sources of a call's terms facts. */
export interface TermsFactsInput {
  /** The acting principal of the run (the human at the end of its on-behalf-of chain). */
  readonly actor: Actor;
  /** The scope node the run acts in. */
  readonly scope?: ScopeRef | undefined;
  /**
   * The host's speech policy (the `SpeechPolicySource` binding `SpeechService` reads): when given, its minors mode and
   * identity answers decide, and `minors` and `isMinor` are not read.
   */
  readonly policy?: AssistantSpeechPolicy | undefined;
  /** The configuration's minors mode (`privacy.minors`), read when no `policy` is given. */
  readonly minors: { readonly mode: "off" | "strict"; readonly unknownAgeIsMinor: boolean };
  /**
   * Whether the person (always a user actor) is a minor, from identity; `undefined` when the age is unknown. Read when
   * no `policy` is given; without either, every age is unknown.
   */
  readonly isMinor?: ((actor: Actor) => boolean | undefined) | undefined;
  /** The data class of calls in the scope (`general`, `health`); `undefined` when the scope names none. */
  readonly dataClassOf: (scope: ScopeRef | undefined) => string | undefined;
  /** Whether the scope's data must not be retained (`privacy.residency.zeroRetentionFor`). */
  readonly zeroRetentionFor: (scope: ScopeRef | undefined) => boolean;
}
