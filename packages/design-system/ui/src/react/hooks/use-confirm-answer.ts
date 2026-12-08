/**
 * Stackra file contract:
 * Purpose: `useConfirmAnswer(options)`, the name and the reason a confirm dialog asks for, the same on web and native
 *          (ReasonDialog, HoldConfirmDialog): what has been typed, whether the typed name matches (`typedNameMatches`),
 *          the reason's problem once the person tried to confirm (`reasonProblemOf`), and a fresh start at each
 *          opening.
 * Boundary: internal, in the shared React layer: the web and native dialogs import it by path. State only; each
 *           runtime draws the fields. The reset at each opening is made while rendering, so no stale name or reason
 *           shows for a frame.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0302 (decision 3: the same behaviour on both
 *          runtimes); STA-3049 (confirm by cost); STA-3360 (a reason for the audit log).
 */
import { useState } from "react";

import type { ReasonProblem } from "#contracts/types/reason-problem.type";
import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { reasonProblemOf } from "#core/functions/reason-problem-of.function";
import { typedNameMatches } from "#core/functions/typed-name-matches.function";
import type { ConfirmAnswerOptions } from "#react/hooks/confirm-answer-options.type";
import type { ConfirmAnswerState } from "#react/hooks/confirm-answer-state.type";
import { useUiText } from "#react/hooks/use-ui-text";

/**
 * Keeps the name and the reason a confirm dialog asks for.
 * @example
 * const answer = useConfirmAnswer({ isShown, name, asksReason: true, reason });
 * <ReasonField {...answer.reasonField} />;
 */
export function useConfirmAnswer({
  isShown,
  name,
  nameLabel,
  asksReason,
  reason,
}: ConfirmAnswerOptions): ConfirmAnswerState {
  const t = useUiText();
  const [typed, setTyped] = useState("");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<ReasonProblem | undefined>(undefined);

  // Each opening starts empty, adjusted while rendering so no stale name or reason shows for a frame.
  const [wasShown, setWasShown] = useState(isShown);
  if (wasShown !== isShown) {
    setWasShown(isShown);
    if (isShown) {
      setTyped("");
      setText("");
      setProblem(undefined);
    }
  }

  return {
    nameField:
      name === undefined
        ? undefined
        : {
            label: nameLabel ?? t(CONFIRM_KEYS.ui.hold_confirm_dialog.name_label, { name }),
            value: typed,
            onChange: setTyped,
          },
    reasonField: {
      rule: reason,
      value: text,
      problem,
      onChange: (next) => {
        setText(next);
        setProblem(undefined);
      },
    },
    isUnlocked: name === undefined || typedNameMatches(typed, name),
    reasonText: text.trim(),
    check: () => {
      const found = asksReason ? reasonProblemOf(text, reason) : undefined;
      if (found !== undefined) setProblem(found);
      return found === undefined;
    },
  };
}
