/**
 * Stackra file contract:
 * Purpose: the native `ContactSupportButton`: a "Contact support" button that opens a Sheet with a message field and a
 *          Send button; Send spins while `onSend` runs, then the sheet closes, the sent line is announced and the line
 *          under the button names the conversation that is open. A failure keeps the sheet open with the catalogue's
 *          failure line, announced.
 * Boundary: the web button's contract on the native `Button`, `Sheet`, `TextArea` and `Text`; every word is the
 *           `ui::requirements.*` catalogue's. Sending only calls `onSend`. The Send button is the sheet's one main
 *           action (`core`).
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3: adapted forms, a sheet for the web modal); ADR 0520; STA-3735; WCAG 2.2
 *          SC 3.3.1, 4.1.3.
 */
import type { ReactElement } from "react";
import { useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { useRequirementAction } from "#react/hooks/use-requirement-action";
import { useUiText } from "#react/hooks/use-ui-text";
import { Button } from "#native/button/button";
import type { ContactSupportButtonProps } from "#native/contact-support-button/contact-support-button.props";
import { Sheet } from "#native/sheet/sheet";
import { Text } from "#native/text/text";
import { TextArea } from "#native/text-area/text-area";

/** The catalogue keys of the Requirements Center words. */
const K = REQUIREMENTS_KEYS.ui.requirements;

/**
 * A button that opens a support message sheet.
 *
 * @example
 * <ContactSupportButton conversationId={item.supportConversationId} onSend={(message) => contact(item.id, message)} />
 */
export function ContactSupportButton({
  conversationId,
  variant = "secondary",
  isDisabled = false,
  onSend,
  className,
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
    // A pending send keeps the sheet up, so its outcome is seen.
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
    if (!outcome.ok) {
      AccessibilityInfo.announceForAccessibility(t(K.failed_support));
      return;
    }
    if (typeof outcome.value === "string" && outcome.value !== "") setOpened(outcome.value);
    setMessage("");
    setIsSent(true);
    setIsOpen(false);
    AccessibilityInfo.announceForAccessibility(t(K.support_sent));
  };

  const status = [
    isSent ? t(K.support_sent) : "",
    conversation == null ? "" : t(K.support_open, { id: conversation }),
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <View {...rest} className={["items-start gap-1", className ?? ""].filter(Boolean).join(" ")}>
      <Button
        variant={variant}
        startIcon="message-circle"
        isDisabled={isDisabled}
        onPress={() => open(true)}
      >
        {t(K.contact_support)}
      </Button>
      {status === "" ? null : (
        <Text type="small" tone="muted" accessibilityLiveRegion="polite">
          {status}
        </Text>
      )}
      <Sheet
        isOpen={isOpen}
        onOpenChange={open}
        isDismissable={!isPending}
        label={t(K.support_title)}
      >
        <Sheet.Header>
          <Sheet.Title>{t(K.support_title)}</Sheet.Title>
          <Sheet.Close label={t(K.close)} />
        </Sheet.Header>
        <Sheet.Body>
          <View className="gap-3">
            <Text tone="muted" type="small">
              {t(K.support_description)}
            </Text>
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
              <Text type="small" tone="danger" accessibilityRole="alert">
                {t(K.failed_support)}
              </Text>
            ) : null}
          </View>
        </Sheet.Body>
        <Sheet.Footer>
          <Button variant="secondary" isDisabled={isPending} onPress={() => open(false)}>
            {t(K.support_cancel)}
          </Button>
          <Button variant="core" isLoading={isPending} onPress={() => void send()}>
            {t(K.support_send)}
          </Button>
        </Sheet.Footer>
      </Sheet>
    </View>
  );
}
