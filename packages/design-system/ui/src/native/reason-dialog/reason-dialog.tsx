/**
 * Stackra file contract:
 * Purpose: the native `ReasonDialog`: the house AlertDialog asking why before an audited change runs. Its body holds
 *          the caller's own content, the name field when `name` is given (the confirm button stays off until it
 *          matches) and the reason field. Confirming with a reason that fails its rule shows and announces the refusal
 *          and keeps the dialog open; a reason that passes is handed to `onConfirm`, trimmed, for the audit log.
 * Boundary: composes the native AlertDialog, TextField and the internal ReasonField; the busy state, the back button
 *           and the dismissal are the AlertDialog's, and a promise from `onConfirm` keeps it open and busy until it
 *           settles. Every opening starts with empty fields. The tone defaults to `danger`. The reason is the
 *           caller's to store.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3049, STA-3033 and STA-3360 (a reason and a typed name before an
 *          audited change); WCAG 2.2 SC 3.3.1, 3.3.2 and 3.3.4.
 */
import { useState, type ReactElement } from "react";
import { View } from "react-native";

import type { ReasonProblem } from "#contracts/types/reason-problem.type";
import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { reasonProblemOf } from "#core/functions/reason-problem-of.function";
import { typedNameMatches } from "#core/functions/typed-name-matches.function";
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
  const [typed, setTyped] = useState("");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<ReasonProblem | undefined>(undefined);

  // Each opening of a controlled dialog starts empty, adjusted while rendering so no stale text shows for a frame.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen === true) {
      setTyped("");
      setText("");
      setProblem(undefined);
    }
  }

  const isUnlocked = name === undefined || typedNameMatches(typed, name);

  return (
    <AlertDialog
      {...rest}
      isOpen={isOpen}
      tone={tone}
      cancelLabel={cancelLabel ?? t(CONFIRM_KEYS.ui.confirm.cancel)}
      isConfirmDisabled={!isUnlocked}
      onConfirm={() => {
        const found = reasonProblemOf(text, reason);
        if (found !== undefined) {
          setProblem(found);
          return false;
        }
        return onConfirm?.(text.trim());
      }}
    >
      <View className="mb-5 gap-3">
        {children}
        {name === undefined ? null : (
          <TextField
            ai={false}
            autoCapitalize="none"
            autoCorrect={false}
            label={nameLabel ?? t(CONFIRM_KEYS.ui.hold_confirm_dialog.name_label, { name })}
            value={typed}
            onChange={setTyped}
          />
        )}
        <ReasonField
          rule={reason}
          value={text}
          problem={problem}
          onChange={(next) => {
            setText(next);
            setProblem(undefined);
          }}
        />
      </View>
    </AlertDialog>
  );
}
