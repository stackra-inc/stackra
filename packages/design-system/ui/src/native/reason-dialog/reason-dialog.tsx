/**
 * Stackra file contract:
 * Purpose: the native `ReasonDialog`: the house AlertDialog asking why before an audited change runs. Its body holds
 *          the caller's own content, the name field when `name` is given (the confirm button stays off until it
 *          matches) and the reason field. Confirming with a reason that fails its rule shows and announces the refusal
 *          and keeps the dialog open; a reason that passes is handed to `onConfirm`, trimmed, for the audit log.
 * Boundary: composes the native AlertDialog, TextField and the internal ReasonField; the busy state, the back button
 *           and the dismissal are the AlertDialog's, and a promise from `onConfirm` keeps it open and busy until it
 *           settles. Every opening starts with empty fields (`useConfirmAnswer`, the same on web). The tone defaults to
 *           `danger`. The reason is the caller's to store.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3049, STA-3033 and STA-3360 (a reason and a typed name before an
 *          audited change); WCAG 2.2 SC 3.3.1, 3.3.2 and 3.3.4.
 */
import type { ReactElement } from "react";
import { View } from "react-native";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { useConfirmAnswer } from "#react/hooks/use-confirm-answer";
import { useUiText } from "#react/hooks/use-ui-text";
import { AlertDialog } from "#native/alert-dialog/alert-dialog";
import { ReasonField } from "#native/reason-dialog/reason-field";
import { TextField } from "#native/text-field/text-field";
import type { ReasonDialogProps } from "#native/reason-dialog/reason-dialog.props";

/** Asks why, and optionally for the name, before an audited change runs. */
export function ReasonDialog({
  reason,
  name,
  nameLabel,
  cancelLabel,
  tone = "danger",
  isOpen,
  onConfirm,
  children,
  ...rest
}: ReasonDialogProps): ReactElement {
  const t = useUiText();
  const answer = useConfirmAnswer({
    isShown: isOpen === true,
    name,
    nameLabel,
    asksReason: true,
    reason,
  });
  return (
    <AlertDialog
      {...rest}
      isOpen={isOpen}
      tone={tone}
      cancelLabel={cancelLabel ?? t(CONFIRM_KEYS.ui.confirm.cancel)}
      isConfirmDisabled={!answer.isUnlocked}
      onConfirm={() => (answer.check() ? onConfirm?.(answer.reasonText) : false)}
    >
      <View className="mb-5 gap-3">
        {children}
        {answer.nameField === undefined ? null : (
          <TextField ai={false} autoCapitalize="none" autoCorrect={false} {...answer.nameField} />
        )}
        <ReasonField {...answer.reasonField} />
      </View>
    </AlertDialog>
  );
}
