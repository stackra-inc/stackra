/**
 * Stackra file contract:
 * Purpose: the web `IdentityCheckDialog`, "Confirm it's you": before a sensitive action it asks the person to prove it is
 *          them, with their passkey (first, when offered) or a code sent to their email, typed into a one-time-code
 *          field that checks itself once it is full. A failed passkey, a code that could not be sent and a wrong code
 *          each say so; "Send a new code" sends another. It closes once they are confirmed, or when they give up.
 * Boundary: a Modal (no press-outside dismissal; Escape gives up) with the house Button, Text and OtpInput. The flow
 *           is the shared `useStepUpFlow`, the same on native; the passkey ceremony and the code are the app's. Pair it
 *           with `useStepUpPrompt` and `retryAfterStepUp` to confirm, then retry the refused request with the same
 *           idempotency key. Problems are alerts, and the words are the catalogue's in the reader's language; the
 *           layout is logical, so it mirrors in right-to-left.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); WCAG 2.2 SC 3.3.1, 3.3.8 and 4.1.3; STA-3799 (IdentityCheckDialog).
 */
import type { ReactElement } from "react";

import { Button } from "#react/button/button";
import { useStepUpFlow } from "#react/hooks/use-step-up-flow";
import { Modal } from "#react/modal/modal";
import { OtpInput } from "#react/otp-input/otp-input";
import type { IdentityCheckDialogProps } from "#react/identity-check-dialog/identity-check-dialog.props";
import { Text } from "#react/text/text";

/** Asks the person to prove it is them before a sensitive action. */
export function IdentityCheckDialog({
  description,
  codeLength = 6,
  ...options
}: IdentityCheckDialogProps): ReactElement {
  const flow = useStepUpFlow(options);
  const isBusy = flow.pending !== undefined;
  return (
    <Modal
      isOpen={flow.isShown}
      onOpenChange={(next) => (next ? flow.open() : flow.cancel())}
      isDismissable={false}
      size="sm"
    >
      <Modal.Header>
        <Modal.Title>{flow.words.title}</Modal.Title>
        {description == null ? null : (
          <Text tone="muted" type="small">
            {description}
          </Text>
        )}
      </Modal.Header>
      <Modal.Body className="grid gap-3">
        {flow.phase === "code" ? (
          <>
            <Text type="small">{flow.words.codeSent}</Text>
            <OtpInput
              length={codeLength}
              label={flow.words.codeLabel}
              value={flow.code}
              onChange={flow.setCode}
              onComplete={flow.verify}
              isDisabled={flow.pending === "verify"}
              isInvalid={flow.problem !== undefined}
              errorMessage={flow.problem}
            />
            <Button
              variant="ghost"
              size="sm"
              isDisabled={isBusy}
              isLoading={flow.pending === "send"}
              onPress={flow.sendCode}
            >
              {flow.words.resend}
            </Button>
          </>
        ) : (
          <>
            {flow.hasPasskey ? (
              <Button
                variant="primary"
                isDisabled={isBusy}
                isLoading={flow.pending === "passkey"}
                onPress={flow.tryPasskey}
              >
                {flow.words.passkey}
              </Button>
            ) : null}
            {flow.hasCode ? (
              <Button
                variant="secondary"
                isDisabled={isBusy}
                isLoading={flow.pending === "send"}
                onPress={flow.sendCode}
              >
                {flow.words.sendCode}
              </Button>
            ) : null}
            {flow.problem === undefined ? null : (
              <Text role="alert" tone="danger" type="small">
                {flow.problem}
              </Text>
            )}
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onPress={flow.cancel}>
          {flow.words.cancel}
        </Button>
        {flow.phase === "code" ? (
          <Button
            variant="primary"
            isDisabled={flow.code.length < codeLength}
            isLoading={flow.pending === "verify"}
            onPress={() => flow.verify(flow.code)}
          >
            {flow.words.confirm}
          </Button>
        ) : null}
      </Modal.Footer>
    </Modal>
  );
}
