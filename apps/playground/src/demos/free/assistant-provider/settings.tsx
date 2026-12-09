/**
 * Stackra file contract:
 * Purpose: the "settings" demo of the web assistant-provider: AssistantProvider over a screen with the launcher and a reply field, and the workspace's switch turning the assistant off without code.
 * Boundary: a demo with no props: @stackra/ui, @stackra/ai's offline mock client and local state only; every word
 *           from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0507 (Ask AI); ADR 0504 (module UI kits).
 */
import { createMockAssistantClient, AssistantProvider } from "@stackra/ai/react";
import { Switch, AssistantLauncher, Text, TextArea, useCatalogueText } from "@stackra/ui/react";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ASSISTANT_PROVIDER_KEYS } from "#src/demos/free/assistant-provider/assistant-provider-keys.constant";

/** The demo's keys. */
const K = ASSISTANT_PROVIDER_KEYS.assistant_provider;
/** The offline client: plain rules, no keys, no network. */
const CLIENT = createMockAssistantClient();

/** Assistant provider: settings. */
export default function Settings() {
  const t = useCatalogueText(MESSAGES.en);
  // In a product this is the workspace's dashboard setting; here a switch stands in for it.
  const [isEnabled, setEnabled] = useState(true);
  return (
    <div className="grid max-w-lg gap-4">
      <Switch label={t(K.switch)} value={isEnabled} onChange={setEnabled} />
      <AssistantProvider
        client={CLIENT}
        settings={{ isEnabled }}
        screen="messages"
        screenLabel={t(K.screen)}
      >
        <div className="grid gap-3">
          <AssistantLauncher />
          <TextArea label={t(K.label)} name="reply" defaultValue={t(K.text)} rows={3} />
          {isEnabled ? null : (
            <Text type="small" tone="muted">
              {t(K.off)}
            </Text>
          )}
        </div>
      </AssistantProvider>
    </div>
  );
}
