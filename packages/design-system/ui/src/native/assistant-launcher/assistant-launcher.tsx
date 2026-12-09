/**
 * Stackra file contract:
 * Purpose: the native `AssistantLauncher`: the "Ask AI" button that opens the Ask AI panel (`AssistantPanel`, which the AI
 *          module's provider renders once).
 * Boundary: `shortcut` is accepted for one API with web and ignored: a touch screen has no keyboard shortcut (the planned
 *           shortcuts ADR binds keys where there is a keyboard). Draws nothing without the AI module or with the assistant off.
 * Runtime: react-native
 * Governing contract: ADR 0507 (the Ask AI launcher).
 */
import type { ReactElement } from "react";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistant } from "#react/hooks/use-assistant";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { AssistantButton } from "#native/assistant-button/assistant-button";
import type { AssistantLauncherProps } from "#native/assistant-launcher/assistant-launcher.props";

/** The Ask AI launcher. */
export function AssistantLauncher({
  // Accepted for one API with web; a touch screen has no shortcut to show.
  shortcut: _shortcut,
  label,
  isIconOnly = false,
  className,
}: AssistantLauncherProps): ReactElement | null {
  const t = useAssistantText();
  const assistant = useAssistant();
  if (!assistant) return null;
  return (
    <AssistantButton
      label={label ?? t(ASSISTANT_KEYS.ui.assistant.ask)}
      isIconOnly={isIconOnly}
      onPress={() => assistant.panel.open()}
      {...(className === undefined ? {} : { className })}
    />
  );
}
