/**
 * Stackra file contract:
 * Purpose: the web `ReasonField`, the reason the ReasonDialog and the HoldConfirmDialog ask before an audited change:
 *          the house TextArea with the rule's label and hint (the catalogue's "Reason" and line otherwise), marked
 *          required unless the rule says it is not, capped at the rule's length, and the refusal (`required`,
 *          `too-short`) as the field's error, announced as it appears.
 * Boundary: internal, not in the `./react` barrel. Drafting with an assistant is off: the reason is the person's own.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3049 and STA-3033 (a reason before an audited change); WCAG 2.2 SC
 *          3.3.1 and 3.3.2.
 */
import type { ReactElement } from "react";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { REASON_MAX_LENGTH } from "#core/constants/reason-max-length.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import { TextArea } from "#react/text-area/text-area";
import type { ReasonRule } from "#contracts/types/reason-rule.type";
import type { ReasonFieldProps } from "#react/reason-dialog/reason-field.props";

/** The reason dialog's words. */
const K = CONFIRM_KEYS.ui.reason_dialog;

/** The rule when the caller gives none: every default. */
const DEFAULT_RULE: ReasonRule = Object.freeze({});

/** The field a reason is typed into. */
export function ReasonField({
  rule = DEFAULT_RULE,
  value,
  problem,
  onChange,
}: ReasonFieldProps): ReactElement {
  const t = useUiText();
  const message =
    problem === "required"
      ? t(K.required)
      : problem === "too-short"
        ? t(K.too_short, { min: rule.minLength ?? 1 })
        : undefined;
  return (
    <TextArea
      ai={false}
      rows={3}
      label={rule.label ?? t(K.label)}
      description={rule.description ?? t(K.description)}
      isRequired={rule.isRequired ?? true}
      isInvalid={problem !== undefined}
      errorMessage={message === undefined ? undefined : <span role="alert">{message}</span>}
      maxLength={rule.maxLength ?? REASON_MAX_LENGTH}
      value={value}
      onChange={onChange}
    />
  );
}
