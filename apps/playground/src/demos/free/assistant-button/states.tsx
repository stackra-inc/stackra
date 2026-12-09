/**
 * Stackra file contract:
 * Purpose: the "states" demo of the web assistant-button: the Ask AI button in its three sizes, icon-only, working with the shimmer, and disabled.
 * Boundary: a demo with no props: @stackra/ui, @stackra/ai's offline mock client and local state only; every word
 *           from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0507 (Ask AI).
 */
import { AssistantButton, Text, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ASSISTANT_BUTTON_KEYS } from "#src/demos/free/assistant-button/assistant-button-keys.constant";

/** The demo's keys. */
const K = ASSISTANT_BUTTON_KEYS.assistant_button;

/** Assistant button: states. */
export default function States() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <div className="grid gap-4">
      <Text type="small" tone="muted">
        {t(K.sizes)}
      </Text>
      <div className="flex flex-wrap items-center gap-3">
        <AssistantButton size="sm" />
        <AssistantButton />
        <AssistantButton size="lg" />
      </div>
      <Text type="small" tone="muted">
        {t(K.forms)}
      </Text>
      <div className="flex flex-wrap items-center gap-3">
        <AssistantButton isIconOnly />
        <AssistantButton label={t(K.improve)} status="working" />
        <AssistantButton isDisabled />
      </div>
    </div>
  );
}
