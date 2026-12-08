/**
 * Stackra file contract:
 * Purpose: `RequirementItem`, one store requirement as the Requirements Center draws it: what it is, its state, how it
 *          is proved, the guided steps, documents and usual wait, what it depends on and what still blocks it, the next
 *          step, the last automatic check and the support conversation.
 * Boundary: types only; the shape of `GET /app/requirements` in `@stackra/requirements`, kept here as the parts' own
 *           prop type so @stackra/ui never imports the server package. Every text a person reads is `LocalizedText`.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); ADR 0302 (decision 3); ADR 0545; STA-3735.
 */
import type { RequirementCheckKind } from "#contracts/enums/requirement-check-kind.enum";
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { LocalizedText } from "#contracts/types/localized-text.type";
import type { RequirementAttestation } from "#contracts/types/requirement-attestation.type";
import type { RequirementCheckResult } from "#contracts/types/requirement-check-result.type";
import type { RequirementStep } from "#contracts/types/requirement-step.type";
import type { RequirementTypicalWait } from "#contracts/types/requirement-typical-wait.type";

/**
 * One store requirement.
 *
 * @example
 * const duns: RequirementItem = {
 *   id: "duns_number",
 *   stores: ["app_store", "google_play"],
 *   title: { en: "D-U-N-S number", ar: "رقم D-U-N-S" },
 *   description: { en: "Your organisation's D-U-N-S number.", ar: "رقم D-U-N-S الخاص بمؤسستك." },
 *   status: "in_progress",
 *   required: true,
 *   checkKind: "attested",
 *   attestation: { question: { en: "Your D-U-N-S number", ar: "رقم D-U-N-S" }, answerKind: "text" },
 *   answer: null,
 *   steps: [],
 *   documents: [],
 *   typicalWait: { minDays: 5, maxDays: 30 },
 *   dependsOn: [],
 *   blockedBy: [],
 *   nextStep: { en: "Request the number from Dun & Bradstreet.", ar: "اطلب الرقم من Dun & Bradstreet." },
 *   lastCheck: null,
 *   supportConversationId: null,
 *   updatedAt: null,
 * };
 */
export interface RequirementItem {
  /** The requirement's stable id, for example `duns_number`. */
  readonly id: string;
  /** The stores that need it. */
  readonly stores: readonly RequirementStore[];
  /** The requirement's name per locale. */
  readonly title: LocalizedText;
  /** What the requirement is and why the store asks for it, per locale. */
  readonly description: LocalizedText;
  /** Where the requirement stands. */
  readonly status: RequirementStatus;
  /** True when publishing is blocked until it is done. */
  readonly required: boolean;
  /** How it is proved: an automatic check or the member's attested answer. */
  readonly checkKind: RequirementCheckKind;
  /** The question of an attested requirement, or null for an automatic one. */
  readonly attestation: RequirementAttestation | null;
  /** The recorded attested answer, or null when none is recorded. */
  readonly answer: string | null;
  /** The guided steps, in order. */
  readonly steps: readonly RequirementStep[];
  /** The documents the member needs at hand, per locale. */
  readonly documents: readonly LocalizedText[];
  /** How long the store usually takes, or null when it does not apply. */
  readonly typicalWait: RequirementTypicalWait | null;
  /** The ids of the requirements this one depends on. */
  readonly dependsOn: readonly string[];
  /** The ids of the dependencies not done yet; while any is left, the requirement cannot start. */
  readonly blockedBy: readonly string[];
  /** What to do next per locale, or null when it is done. */
  readonly nextStep: LocalizedText | null;
  /** The last automatic check, or null when none has run. */
  readonly lastCheck: RequirementCheckResult | null;
  /** The support conversation opened about this requirement, or null. */
  readonly supportConversationId: string | null;
  /** When it last changed, as an ISO 8601 date and time, or null. */
  readonly updatedAt: string | null;
}
