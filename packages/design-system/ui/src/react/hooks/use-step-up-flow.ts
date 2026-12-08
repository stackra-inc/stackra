/**
 * Stackra file contract:
 * Purpose: `useStepUpFlow(options)`, the IdentityCheckDialog's flow the same on web and native: each opening starts on the
 *          choice; the passkey runs and closes the dialog once it proves the person; the code is sent, then checked,
 *          and a wrong one is cleared with "That code is not right"; a passkey that fails or a code that cannot be sent
 *          says so; giving up calls `onCancel`. Only one step runs at a time.
 * Boundary: internal, in the shared React layer: the web and native IdentityCheckDialog import it by path. State only; each
 *           runtime draws it. A step whose answer comes back after the person gave up, or after a newer step, is
 *           dropped, so a late passkey never confirms a dialog the person closed.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0302 (decision 3); STA-3799 (IdentityCheckDialog).
 */
import { useRef, useState } from "react";

import { STEP_UP_DIALOG_KEYS } from "#core/constants/step-up-dialog-keys.constant";
import { isolateText } from "#core/functions/isolate-text.function";
import type { StepUpFlow } from "#react/hooks/step-up-flow.type";
import type { StepUpFlowOptions } from "#react/hooks/step-up-flow-options.type";
import { useUiText } from "#react/hooks/use-ui-text";

/** The dialog's words. */
const K = STEP_UP_DIALOG_KEYS.ui.step_up_dialog;

/** What went wrong. */
type Problem = "passkey_failed" | "code_wrong" | "send_failed";

/**
 * Keeps a IdentityCheckDialog's flow.
 * @example
 * const flow = useStepUpFlow({ isOpen, onOpenChange, onPasskey, onSendCode, onVerifyCode });
 */
export function useStepUpFlow({
  isOpen,
  defaultOpen = false,
  onOpenChange,
  onPasskey,
  onSendCode,
  onVerifyCode,
  codeDestination,
  onConfirmed,
  onCancel,
}: StepUpFlowOptions): StepUpFlow {
  const t = useUiText();
  const [ownIsOpen, setOwnIsOpen] = useState(defaultOpen);
  const isShown = isOpen ?? ownIsOpen;
  const [phase, setPhase] = useState<StepUpFlow["phase"]>("choose");
  const [pending, setPending] = useState<StepUpFlow["pending"]>(undefined);
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<Problem | undefined>(undefined);
  // Each step takes the next number; an answer for an older number is dropped.
  const attempt = useRef(0);

  // Each opening starts on the choice, adjusted while rendering so nothing stale shows for a frame.
  const [wasShown, setWasShown] = useState(isShown);
  if (wasShown !== isShown) {
    setWasShown(isShown);
    if (isShown) {
      setPhase("choose");
      setPending(undefined);
      setCode("");
      setProblem(undefined);
    }
  }

  const setShown = (next: boolean) => {
    if (isOpen === undefined) setOwnIsOpen(next);
    onOpenChange?.(next);
  };
  const run = (
    step: NonNullable<StepUpFlow["pending"]>,
    work: () => unknown,
    done: (answer: unknown) => void,
    failed: Problem,
  ) => {
    attempt.current += 1;
    const mine = attempt.current;
    setPending(step);
    setProblem(undefined);
    Promise.resolve()
      .then(work)
      .then(
        (answer) => {
          if (mine !== attempt.current) return;
          setPending(undefined);
          done(answer);
        },
        () => {
          if (mine !== attempt.current) return;
          setPending(undefined);
          setProblem(failed);
        },
      );
  };
  const confirmed = () => {
    attempt.current += 1;
    onConfirmed?.();
    setShown(false);
  };

  return {
    isShown,
    phase,
    pending,
    code,
    setCode,
    hasPasskey: onPasskey !== undefined,
    hasCode: onSendCode !== undefined && onVerifyCode !== undefined,
    problem: problem === undefined ? undefined : t(K[problem]),
    words: {
      title: t(K.title),
      passkey: t(K.passkey),
      sendCode: t(K.send_code),
      codeLabel: t(K.code_label),
      codeSent:
        codeDestination === undefined
          ? t(K.code_sent)
          : t(K.code_sent_to, { destination: isolateText(codeDestination) }),
      resend: t(K.resend),
      confirm: t(K.confirm),
      cancel: t(K.cancel),
    },
    tryPasskey: () =>
      run(
        "passkey",
        () => onPasskey?.(),
        (isProven) => (isProven === true ? confirmed() : setProblem("passkey_failed")),
        "passkey_failed",
      ),
    sendCode: () =>
      run(
        "send",
        () => onSendCode?.(),
        () => {
          setPhase("code");
          setCode("");
        },
        "send_failed",
      ),
    verify: (typed) =>
      run(
        "verify",
        () => onVerifyCode?.(typed),
        (isMatch) => {
          if (isMatch === true) {
            confirmed();
            return;
          }
          setCode("");
          setProblem("code_wrong");
        },
        "code_wrong",
      ),
    cancel: () => {
      attempt.current += 1;
      setPending(undefined);
      onCancel?.();
      setShown(false);
    },
    open: () => setShown(true),
  };
}
