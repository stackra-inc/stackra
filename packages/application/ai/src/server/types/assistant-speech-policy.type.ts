/**
 * Stackra file contract:
 * Purpose: `AssistantSpeechPolicy`, the two answers of the host's speech policy the assistant server reads: identity's
 *          answer whether a person is a minor, and the scope's minors mode.
 * Boundary: a type only, the shape of the first two members of `SpeechPolicySource` from
 *           `@stackra/integrations/contracts`, so the host passes the very binding `SpeechService` reads and the
 *           dictation rules a client receives come from the answer the speech service enforces. It is not imported
 *           from there: `@stackra/integrations` depends on `@stackra/ai` (through clients, iam and rules), so this
 *           package may not depend on it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27; the amendments of 2026-12-05 for phase 3 and the joined
 *                     branches).
 */
import type { Actor } from "@stackra/contracts";

/** What the server asks the host's speech policy. */
export interface AssistantSpeechPolicy {
  /** Identity's answer for the person (always a user actor): `true` a minor, `false` an adult, `undefined` unknown. */
  readonly minorStatus: (person: Actor) => Promise<boolean | undefined>;

  /** The scope's minors mode and whether an unknown age counts as a minor. */
  readonly minors: (scopeId: string | undefined) => Promise<{
    readonly mode: "off" | "strict";
    readonly unknownAgeIsMinor: boolean;
  }>;
}
