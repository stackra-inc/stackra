/**
 * Stackra file contract:
 * Purpose: the native `ReasonField`, the reason the native ReasonDialog and HoldConfirmDialog ask before an audited
 *          change: the house TextArea with the rule's label and hint (the catalogue's "Reason" and line otherwise),
 *          marked required unless the rule says it is not, capped at the rule's length, and the refusal (`required`,
 *          `too-short`) as the field's error, which VoiceOver and TalkBack are told as it appears.
 * Boundary: internal, not in the `./native` barrel. Drafting with an assistant is off: the reason is the person's own.
 *           The words and limits come from `useReasonField`, the same on web.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3049 and STA-3033 (a reason before an audited change); WCAG 2.2 SC
 *          3.3.1 and 3.3.2.
 */
import { useEffect, type ReactElement } from "react";
import { AccessibilityInfo } from "react-native";

import { useReasonField } from "#react/hooks/use-reason-field";
import { TextArea } from "#native/text-area/text-area";
import type { ReasonFieldProps } from "#native/reason-dialog/reason-field.props";

/** The field a reason is typed into. */
export function ReasonField({ rule, value, problem, onChange }: ReasonFieldProps): ReactElement {
  const { message, ...words } = useReasonField({ rule, problem });
  // A refusal is news to a screen reader, which reads no field error by itself.
  useEffect(() => {
    if (message !== undefined) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  return (
    <TextArea
      ai={false}
      rows={3}
      {...words}
      isInvalid={problem !== undefined}
      errorMessage={message}
      value={value}
      onChange={onChange}
    />
  );
}
