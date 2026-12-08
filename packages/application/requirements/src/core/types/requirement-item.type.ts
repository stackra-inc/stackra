/**
 * Stackra file contract:
 * Purpose: `RequirementItem`, one row of a store's checklist as the Requirements Center shows it: the catalogue entry
 *          joined with the scope's progress, what blocks it and the next step.
 * Boundary: type only; `checklistOf` builds it, the list query returns it, and the `@stackra/ui` parts render the same
 *           shape. Dates are ISO 8601 strings, so it crosses HTTP unchanged.
 * Runtime: isomorphic
 * Governing contract: STA-3735.
 */
import type { AttestationAnswerKind } from "#contracts/enums/attestation-answer-kind.enum";
import type { RequirementCheckKind } from "#contracts/enums/requirement-check-kind.enum";
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { LocalizedText } from "@stackra/contracts";
import type { RequirementStep } from "#contracts/types/requirement-step.type";

/**
 * Everything one checklist row and its steps drawer need.
 *
 * @example
 * checklist.items.filter((item) => item.required && item.status !== "done");
 */
export type RequirementItem = {
  /** The catalogue id of the requirement, `duns_number`. */
  readonly id: string;
  /** The stores whose checklists list it. */
  readonly stores: readonly RequirementStore[];
  /** The requirement in a few words, per locale. */
  readonly title: LocalizedText;
  /** Why it is needed and what done looks like, per locale. */
  readonly description: LocalizedText;
  /** Where the scope stands on it; `not_started` when it has no progress yet. */
  readonly status: RequirementStatus;
  /** Whether the publishing gate waits on it. */
  readonly required: boolean;
  /** How it is proven done: an automatic check or the member's attestation. */
  readonly checkKind: RequirementCheckKind;
  /** The question and answer kind of an attested requirement; null for an automatic one. */
  readonly attestation: {
    readonly question: LocalizedText;
    readonly answerKind: AttestationAnswerKind;
  } | null;
  /** The recorded answer; null until attested. */
  readonly answer: string | null;
  /** The guided steps, in order. */
  readonly steps: readonly RequirementStep[];
  /** The documents the member needs at hand. */
  readonly documents: readonly LocalizedText[];
  /** How long the store usually takes, in days; null when nothing outside the member waits. */
  readonly typicalWait: { readonly minDays: number; readonly maxDays: number } | null;
  /** The requirements that must be done before this one starts. */
  readonly dependsOn: readonly string[];
  /** The dependencies not done yet. */
  readonly blockedBy: readonly string[];
  /** What to do next; null when done. */
  readonly nextStep: LocalizedText | null;
  /** The last automatic check; null before the first. */
  readonly lastCheck: {
    readonly passed: boolean;
    readonly code: string;
    readonly message: LocalizedText | null;
    readonly at: string;
  } | null;
  /** The support conversation opened about it; null when none. */
  readonly supportConversationId: string | null;
  /** When the scope last changed it; null when never touched. */
  readonly updatedAt: string | null;
};
