/**
 * Stackra file contract:
 * Purpose: the native `ReasonField`, the reason the native ReasonDialog and HoldConfirmDialog ask before an audited
 *          change: the house TextArea with the rule's label and hint (the catalogue's "Reason" and line otherwise),
 *          marked required unless the rule says it is not, capped at the rule's length, and the refusal (`required`,
 *          `too-short`) as the field's error, which VoiceOver and TalkBack are told as it appears.
 * Boundary: internal, not in the `./native` barrel. Drafting with an assistant is off: the reason is the person's own.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3049 and STA-3033 (a reason before an audited change); WCAG 2.2 SC
 *          3.3.1 and 3.3.2.
 */
import { useEffect, type ReactElement } from "react";
import { AccessibilityInfo } from "react-native";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { REASON_MAX_LENGTH } from "#core/constants/reason-max-length.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import { TextArea } from "#native/text-area/text-area";
import type { ReasonRule } from "#contracts/types/reason-rule.type";
import type { ReasonFieldProps } from "#native/reason-dialog/reason-field.props";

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
  useEffect(() => {
    if (message !== undefined) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  return (
    <TextArea
      ai={false}
      rows={3}
      label={rule.label ?? t(K.label)}
      description={rule.description ?? t(K.description)}
      isRequired={rule.isRequired ?? true}
      isInvalid={problem !== undefined}
      errorMessage={message}
      maxLength={rule.maxLength ?? REASON_MAX_LENGTH}
      value={value}
      onChange={onChange}
    />
  );
}
