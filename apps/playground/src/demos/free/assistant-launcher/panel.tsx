/**
 * Stackra file contract:
 * Purpose: the "panel" demo of the web assistant-launcher: the Ask AI launcher with its shortcut, opening the side panel that knows the screen (offline mock).
 * Boundary: a demo with no props: @stackra/ui, @stackra/ai's offline mock client and local state only; every word
 *           from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0507 (Ask AI).
 */
import { createMockAssistantClient, AssistantProvider } from "@stackra/ai/react";
import { AssistantLauncher, Text, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ASSISTANT_LAUNCHER_KEYS } from "#src/demos/free/assistant-launcher/assistant-launcher-keys.constant";

/** The demo's keys. */
const K = ASSISTANT_LAUNCHER_KEYS.assistant_launcher;
/** The offline client: plain rules, no keys, no network. */
const CLIENT = createMockAssistantClient();

/** Assistant launcher: panel. */
export default function Panel() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <AssistantProvider client={CLIENT} screen="orders" screenLabel={t(K.screen)}>
      <div className="grid gap-3">
        <AssistantLauncher />
        <Text type="small" tone="muted">
          {t(K.hint)}
        </Text>
      </div>
    </AssistantProvider>
  );
}
