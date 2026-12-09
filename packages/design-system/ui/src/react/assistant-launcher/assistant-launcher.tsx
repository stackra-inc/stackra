/**
 * Stackra file contract:
 * Purpose: the web `AssistantLauncher`: the "Ask AI" button with its shortcut hint (`Mod+J` read as `⌘J` or `Ctrl+J`),
 *          which opens the Ask AI panel (`AssistantPanel`, drawn once by the AI module's provider).
 * Boundary: the shortcut is shown, announced (`aria-keyshortcuts`) and bound through the shortcut registry as the
 *           `ai.ask` action (ADR 0508), so a person can remap it. Draws and binds nothing without the AI module or with
 *           The assistant off for the screen.
 * Runtime: browser
 * Governing contract: ADR 0507 (the Ask AI launcher and side panel); ADR 0508 (the `ai.ask` binding); WCAG 2.2 SC
 *          2.1.1, 4.1.2.
 */
import { Kbd } from "@heroui/react";
import { useShortcutAction } from "@stackra/shortcuts/react";
import type { ReactElement } from "react";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistant } from "#react/hooks/use-assistant";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { AssistantButton } from "#react/assistant-button/assistant-button";
import type { AssistantLauncherProps } from "#react/assistant-launcher/assistant-launcher.props";

/** `Mod+J` as read on this device: `⌘J` on Apple, `Ctrl+J` elsewhere. */
function shortcutText(shortcut: string): string {
  const isApple = typeof navigator !== "undefined" && /Mac|iPhone|iPad/u.test(navigator.userAgent);
  return isApple ? shortcut.replace(/Mod\+/u, "⌘") : shortcut.replace(/Mod/u, "Ctrl");
}

/** The Ask AI launcher. */
export function AssistantLauncher({
  shortcut = "Mod+J",
  label,
  isIconOnly = false,
  className,
}: AssistantLauncherProps): ReactElement | null {
  const t = useAssistantText();
  const assistant = useAssistant();
  useShortcutAction(
    assistant
      ? {
          id: "ai.ask",
          label: label ?? t(ASSISTANT_KEYS.ui.assistant.ask),
          shortcut: shortcut.toLowerCase(),
          scope: "app",
          run: () => assistant.panel.open(),
        }
      : undefined,
  );
  if (!assistant) return null;
  const keys = shortcutText(shortcut);
  return (
    <span data-slot="assistant-launcher" className="inline-flex items-center gap-2">
      <AssistantButton
        label={label ?? t(ASSISTANT_KEYS.ui.assistant.ask)}
        isIconOnly={isIconOnly}
        aria-keyshortcuts={shortcut.replace("Mod", "Meta")}
        aria-description={t(ASSISTANT_KEYS.ui.assistant.shortcut, { keys })}
        onPress={() => assistant.panel.open()}
        {...(className === undefined ? {} : { className })}
      />
      {isIconOnly ? null : (
        <Kbd aria-hidden className="hidden sm:inline-flex">
          <Kbd.Content>{keys}</Kbd.Content>
        </Kbd>
      )}
    </span>
  );
}
