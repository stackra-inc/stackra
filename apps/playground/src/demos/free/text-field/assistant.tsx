/**
 * Stackra file contract:
 * Purpose: the "assistant" demo of the web text-field: a message field with Ask AI: hover or focus it to rewrite, shorten, translate or change the tone (offline mock).
 * Boundary: a demo with no props: @stackra/ui, @stackra/ai's offline mock client and local state only; every word
 *           from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0507 (Ask AI).
 */
import { createMockAssistantClient, AssistantProvider } from "@stackra/ai/react";
import { TextField, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { TEXT_FIELD_KEYS } from "#src/demos/free/text-field/text-field-keys.constant";

/** The demo's keys. */
const K = TEXT_FIELD_KEYS.text_field;
/** The offline client: plain rules, no keys, no network. */
const CLIENT = createMockAssistantClient();

/** Text field: Ask AI. */
export default function Assistant() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <AssistantProvider client={CLIENT} screen="order" screenLabel={t(K.assistant_screen)}>
      <div className="max-w-md">
        <TextField
          label={t(K.assistant_label)}
          name="message"
          defaultValue={t(K.assistant_text)}
          description={t(K.assistant_hint)}
        />
      </div>
    </AssistantProvider>
  );
}
