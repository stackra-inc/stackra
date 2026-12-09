/**
 * Stackra file contract:
 * Purpose: the "assistant" demo of the web text-area: a reply the assistant can tidy, continue as ghost text or translate, and an empty description the assistant can draft (offline mock).
 * Boundary: a demo with no props: @stackra/ui, @stackra/ai's offline mock client and local state only; every word
 *           from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0507 (Ask AI).
 */
import { createMockAssistantClient, AssistantProvider } from "@stackra/ai/react";
import { TextArea, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { TEXT_AREA_KEYS } from "#src/demos/free/text-area/text-area-keys.constant";

/** The demo's keys. */
const K = TEXT_AREA_KEYS.text_area;
/** The offline client: plain rules, no keys, no network. */
const CLIENT = createMockAssistantClient();

/** Text area: Ask AI. */
export default function Assistant() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <AssistantProvider client={CLIENT} screen="messages" screenLabel={t(K.assistant_screen)}>
      <div className="grid max-w-md gap-4">
        <TextArea
          label={t(K.assistant_reply_label)}
          name="reply"
          defaultValue={t(K.assistant_reply)}
          rows={3}
        />
        <TextArea
          label={t(K.assistant_empty_label)}
          name="description"
          description={t(K.assistant_empty_hint)}
          rows={3}
        />
      </div>
    </AssistantProvider>
  );
}
