/**
 * Stackra file contract:
 * Purpose: the native `IdentityCheckDialog`, "Confirm it's you": before a sensitive action it asks the person to prove it is
 *          them, with their passkey (first, when offered) or a code sent to their email, typed into a one-time-code
 *          field that checks itself once it is full. A failed passkey, a code that could not be sent and a wrong code
 *          each say so, and VoiceOver and TalkBack are told; "Send a new code" sends another. It closes once they are
 *          confirmed, or when they give up.
 * Boundary: a Modal (no press-outside dismissal; the back button gives up) with the house Button, Text and OtpInput.
 *           The flow is the shared `useStepUpFlow`, the same on web; the passkey ceremony and the code are the app's.
 *           Pair it with `useStepUpPrompt` and `retryAfterStepUp` to confirm, then retry the refused request with the
 *           same idempotency key. Uniwind's layout follows the layout direction, so it mirrors in right-to-left.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3799 (IdentityCheckDialog).
 */
import { useEffect, type ReactElement } from "react";
import { AccessibilityInfo, View } from "react-native";

import { useStepUpFlow } from "#react/hooks/use-step-up-flow";
import { Button } from "#native/button/button";
import { Modal } from "#native/modal/modal";
import { OtpInput } from "#native/otp-input/otp-input";
import type { IdentityCheckDialogProps } from "#native/identity-check-dialog/identity-check-dialog.props";
import { Text } from "#native/text/text";

/** Asks the person to prove it is them before a sensitive action. */
export function IdentityCheckDialog({
  description,
  codeLength = 6,
  ...options
}: IdentityCheckDialogProps): ReactElement {
  const flow = useStepUpFlow(options);
  const isBusy = flow.pending !== undefined;
  // A problem is news to a screen reader, which reads no field error or text change by itself.
  const { problem } = flow;
  useEffect(() => {
    if (problem !== undefined) AccessibilityInfo.announceForAccessibility(problem);
  }, [problem]);
  return (
    <Modal
      isOpen={flow.isShown}
      onOpenChange={(next) => (next ? flow.open() : flow.cancel())}
      isDismissable={false}
      label={flow.words.title}
    >
      <Modal.Header>
        <Modal.Title>{flow.words.title}</Modal.Title>
        {description == null ? null : (
          <Text tone="muted" type="small">
            {description}
          </Text>
        )}
      </Modal.Header>
      <View className="gap-3 py-2">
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
              isInvalid={problem !== undefined}
              errorMessage={problem}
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
            {problem === undefined ? null : (
              <Text tone="danger" type="small">
                {problem}
              </Text>
            )}
          </>
        )}
      </View>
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
