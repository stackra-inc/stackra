/**
 * Stackra file contract:
 * Purpose: `failureWordsOf`, the catalogue keys a failure is worded with: its kind's title and description and its next
 *          step's label (none for the step `none`), so a toast, an inline error and an ErrorState read the same words.
 * Boundary: pure; keys only, which each runtime formats in the reader's language. Internal, not in the `.` barrel: the
 *           components import it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0080 (typed i18n keys); STA-3746 (one error list).
 */
import type { I18nKey } from "@stackra/i18n";

import type { FailureKind } from "#contracts/enums/failure-kind.enum";
import type { FailureStep } from "#contracts/enums/failure-step.enum";
import type { Failure } from "#contracts/types/failure.type";
import { FAILURE_KEYS } from "#core/constants/failure-keys.constant";
import type { FailureWords } from "#core/types/failure-words.type";

/** The words of the error list. */
const K = FAILURE_KEYS.ui.failure;

/** The title and description of each kind. */
const KIND: Readonly<
  Record<FailureKind, { readonly title: I18nKey; readonly description: I18nKey }>
> = Object.freeze({
  validation: K.validation,
  permission: K.permission,
  entitlement: K.entitlement,
  expired: K.expired,
  "not-found": K.not_found,
  conflict: K.conflict,
  "rate-limited": K.rate_limited,
  network: K.network,
  unavailable: K.unavailable,
  integration: K.integration,
  server: K.server,
});

/** The label of each step that is drawn. */
const STEP: Readonly<Record<Exclude<FailureStep, "none">, I18nKey>> = Object.freeze({
  retry: K.step.retry,
  reload: K.step.reload,
  "sign-in": K.step.sign_in,
  settings: K.step.settings,
});

/**
 * The keys of a failure's words.
 *
 * @param failure - the kind and step `failureOf` gave
 * @returns the title and description keys of the kind, and the step's label key unless the step is `none`
 * @example
 * failureWordsOf({ kind: "network", step: "retry" }); // { title: "ui::failure.network.title", …, step: "ui::failure.step.retry" }
 */
export function failureWordsOf(failure: Pick<Failure, "kind" | "step">): FailureWords {
  const { title, description } = KIND[failure.kind];
  return failure.step === "none"
    ? { title, description }
    : { title, description, step: STEP[failure.step] };
}
