/**
 * Stackra file contract:
 * Purpose: the web `ContactSupportButton`: a "Contact support" button that opens a small Modal with a message field and
 *          a Send button; Send spins while `onSend` runs, then the dialog closes and a polite status line says the
 *          message went and which conversation is open. A failure keeps the dialog open with the catalogue's failure
 *          line as an alert. While a conversation is open, the line under the button names it.
 * Boundary: builds on `Button`, `Modal`, `TextArea`, `Stack` and `Text`; every word is the `ui::requirements.*`
 *           catalogue's. Sending only calls `onSend`: the host posts the message to the support route. The Send button
 *           is the dialog's one main action (`core`).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0520 (one main action per overlay); STA-3735; WCAG 2.2 SC 3.3.1,
 *          4.1.3.
 */
import type { ReactElement } from "react";
import { useState } from "react";

import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { Button } from "#react/button/button";
import type { ContactSupportButtonProps } from "#react/contact-support-button/contact-support-button.props";
import { useRequirementAction } from "#react/hooks/use-requirement-action";
import { useUiText } from "#react/hooks/use-ui-text";
import { Stack } from "#react/layout/stack";
import { Modal } from "#react/modal/modal";
import { Text } from "#react/text/text";
import { TextArea } from "#react/text-area/text-area";

/** The catalogue keys of the Requirements Center words. */
const K = REQUIREMENTS_KEYS.ui.requirements;

/**
 * A button that opens a support message dialog.
 *
 * @example
 * <ContactSupportButton conversationId={item.supportConversationId} onSend={(message) => contact(item.id, message)} />
 */
export function ContactSupportButton({
  conversationId,
  variant = "secondary",
  isDisabled = false,
  onSend,
  ...rest
}: ContactSupportButtonProps): ReactElement {
  const t = useUiText();
  const action = useRequirementAction();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [isTried, setIsTried] = useState(false);
  // The conversation the last send opened, when the host resolved its id; the prop wins once the host reloads.
  const [opened, setOpened] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);
  const isPending = action.pending === "support";
  const isBlank = message.trim() === "";
  const conversation = conversationId ?? opened;

  const open = (next: boolean) => {
    // A pending send keeps the dialog up, so its outcome is seen.
    if (isPending) return;
    setIsOpen(next);
    if (next) {
      setIsTried(false);
      action.reset();
    }
  };

  const send = async () => {
    setIsTried(true);
    if (isBlank || isPending) return;
    const outcome = await action.run("support", () => onSend(message.trim()));
    if (!outcome.ok) return;
    if (typeof outcome.value === "string" && outcome.value !== "") setOpened(outcome.value);
    setMessage("");
    setIsSent(true);
    setIsOpen(false);
  };

  return (
    <div {...rest} data-slot="contact-support-button">
      <Stack gap="xs" align="start">
        <Modal
          isOpen={isOpen}
          onOpenChange={open}
          isDismissable={!isPending}
          size="sm"
          onConfirm={() => void send()}
          trigger={
            <Button variant={variant} startIcon="message-circle" isDisabled={isDisabled}>
              {t(K.contact_support)}
            </Button>
          }
        >
          <Modal.Header>
            <Modal.Title>{t(K.support_title)}</Modal.Title>
            <Text tone="muted" type="small">
              {t(K.support_description)}
            </Text>
            <Modal.Close label={t(K.close)} isDisabled={isPending} />
          </Modal.Header>
          <Modal.Body>
            <Stack gap="sm">
              <TextArea
                label={t(K.support_message)}
                value={message}
                onChange={setMessage}
                isRequired
                isInvalid={isTried && isBlank}
                errorMessage={t(K.support_required)}
                isDisabled={isPending}
                rows={4}
              />
              {action.failed === "support" ? (
                <Text type="small" tone="danger" role="alert">
                  {t(K.failed_support)}
                </Text>
              ) : null}
            </Stack>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" isDisabled={isPending} onPress={() => open(false)}>
              {t(K.support_cancel)}
            </Button>
            <Button variant="core" isLoading={isPending} onPress={() => void send()}>
              {t(K.support_send)}
            </Button>
          </Modal.Footer>
        </Modal>
        <Text type="small" tone="muted" role="status">
          {isSent ? `${t(K.support_sent)} ` : ""}
          {conversation == null ? "" : t(K.support_open, { id: conversation })}
        </Text>
      </Stack>
    </div>
  );
}
