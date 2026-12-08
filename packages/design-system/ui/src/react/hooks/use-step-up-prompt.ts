/**
 * Stackra file contract:
 * Purpose: `useStepUpPrompt()`, a IdentityCheckDialog driven by a promise: `prompt()` opens it and resolves true once the
 *          person is confirmed, false when they give up, so `retryAfterStepUp(send, stepUp.prompt)` can confirm and
 *          then retry with the same idempotency key.
 * Boundary: in the shared React layer, exported from `./react` and `./native`. It keeps the open state and the
 *           waiting answer; the dialog itself, with the app's passkey and code handlers, is the caller's to render.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); STA-3799 (confirm, then retry).
 */
import { useRef, useState } from "react";

import type { StepUpPrompt } from "#react/hooks/step-up-prompt.type";

/**
 * A IdentityCheckDialog driven by a promise.
 * @example
 * const stepUp = useStepUpPrompt();
 * const refund = () => retryAfterStepUp((key) => api.refund(id, { idempotencyKey: key }), stepUp.prompt);
 * <IdentityCheckDialog {...stepUp.dialog} onPasskey={passkey} onSendCode={sendCode} onVerifyCode={verifyCode} />;
 */
export function useStepUpPrompt(): StepUpPrompt {
  const [isOpen, setOpen] = useState(false);
  const answer = useRef<((isConfirmed: boolean) => void) | undefined>(undefined);
  const settle = (isConfirmed: boolean) => {
    const resolve = answer.current;
    answer.current = undefined;
    setOpen(false);
    resolve?.(isConfirmed);
  };
  return {
    prompt: () =>
      new Promise<boolean>((resolve) => {
        answer.current?.(false);
        answer.current = resolve;
        setOpen(true);
      }),
    dialog: {
      isOpen,
      onOpenChange: (next) => {
        if (!next) settle(false);
      },
      onConfirmed: () => settle(true),
      onCancel: () => settle(false),
    },
  };
}
