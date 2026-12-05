/**
 * Stackra file contract:
 * Purpose: `SpeechPolicyCase`, what a host gives `checkSpeechPolicy` about its own data: a person identity knows is a
 *          minor, one it knows is an adult, one whose age it does not know, and a scope with no residency region.
 * Boundary: a type only, in `./testing`. The people are user actors from the host's seed or test data; the kit builds
 *           the agent and service actors around them itself.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27; phase 3 amendment, final check F-L1); ADR 0269 (decision 3).
 */
import type { Actor } from "@stackra/contracts";

/** The host's fixtures for one speech policy check. */
export interface SpeechPolicyCase {
  /** A name for the case, used in every failure message. */
  readonly name: string;

  /** A user identity knows is a minor. */
  readonly minor: Actor;

  /** A user identity knows is an adult. */
  readonly adult: Actor;

  /** A user whose age identity does not know. */
  readonly unknown: Actor;

  /** A scope with no residency region set; omitted when the host has none to offer. */
  readonly scopeWithoutResidency?: string;
}
