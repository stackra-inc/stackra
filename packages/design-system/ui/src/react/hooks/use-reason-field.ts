/**
 * Stackra file contract:
 * Purpose: `useReasonField({ rule, problem })`, the words and limits of the field a reason is typed into, the same on
 *          web and native: the rule's label and hint or the catalogue's, required unless the rule says otherwise, the
 *          longest length (500 by default), and the words for a reason that is missing or too short.
 * Boundary: internal, in the shared React layer: the web and native reason fields import it by path. Words only; each
 *           runtime draws the field and says the problem its own way (an alert on web, an announcement on native).
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0302 (decision 3); STA-3049; STA-3360 (a reason for
 *          the audit log).
 */
import type { ReasonProblem } from "#contracts/types/reason-problem.type";
import type { ReasonRule } from "#contracts/types/reason-rule.type";
import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { REASON_MAX_LENGTH } from "#core/constants/reason-max-length.constant";
import type { ReasonFieldWords } from "#react/hooks/reason-field-words.type";
import { useUiText } from "#react/hooks/use-ui-text";

/** The reason field's words. */
const K = CONFIRM_KEYS.ui.reason_dialog;

/**
 * Words the field a reason is typed into.
 * @example
 * const { message, ...words } = useReasonField({ rule, problem });
 */
export function useReasonField({
  rule,
  problem,
}: {
  readonly rule?: ReasonRule | undefined;
  readonly problem?: ReasonProblem | undefined;
}): ReasonFieldWords {
  const t = useUiText();
  return {
    label: rule?.label ?? t(K.label),
    description: rule?.description ?? t(K.description),
    isRequired: rule?.isRequired ?? true,
    maxLength: rule?.maxLength ?? REASON_MAX_LENGTH,
    message:
      problem === "required"
        ? t(K.required)
        : problem === "too-short"
          ? t(K.too_short, { min: rule?.minLength ?? 1 })
          : undefined,
  };
}
