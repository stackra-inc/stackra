/**
 * Stackra file contract:
 * Purpose: the "basics" demo of the web assistant (@stackra/blocks): the widget's parts laid out inline under
 *          `AssistantProvider` (state line, conversation and composer) over the kit's mock transport, a shop assistant
 *          that answers which orders are late with its reasoning and a source.
 * Boundary: a demo with no props: the kit's mock transport answers in the page (no network, no model, ADR 0538
 *           decision 39); every word from the catalogue, the product words as the demo's configuration. The same file
 *           is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0538 (decisions 31, 32 and 39).
 */
import { createAssistantClient, createMockTransport } from "@stackra/ai/client";
import type { AssistantPublicConfig } from "@stackra/ai/contracts";
import { AssistantProvider } from "@stackra/ai/hooks";
import { AssistantComposer, AssistantStatus, AssistantThread } from "@stackra/blocks/assistant";
import { useCatalogueText, useDesignSystem } from "@stackra/ui/react";
import { useMemo } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ASSISTANT_WIDGET_KEYS } from "#src/demos/free/assistant-widget/assistant-widget-keys.constant";

/** The demo's keys. */
const K = ASSISTANT_WIDGET_KEYS.assistant_widget.basics;

/** Assistant widget: the conversation inline, answered by the mock transport. */
export default function Basics() {
  const en = useCatalogueText(MESSAGES.en);
  const ar = useCatalogueText(MESSAGES.ar);
  // The scripted answer is in the reader's language, as a real assistant's would be.
  const t = useDesignSystem().locale.startsWith("ar") ? ar : en;
  const client = useMemo(() => {
    const transport = createMockTransport({
      respond: (message) =>
        message.type !== "send"
          ? []
          : [
              { chunk: { type: "start" } },
              { chunk: { type: "reasoning-start", id: "r" } },
              { chunk: { type: "reasoning-delta", id: "r", delta: t(K.reasoning) } },
              { chunk: { type: "reasoning-end", id: "r" } },
              { chunk: { type: "text-start", id: "t" } },
              { chunk: { type: "text-delta", id: "t", delta: t(K.answer) } },
              { chunk: { type: "text-end", id: "t" } },
              {
                chunk: {
                  type: "source-url",
                  sourceId: "orders",
                  url: "https://example.com/orders",
                  title: t(K.source),
                },
              },
              { chunk: { type: "finish" } },
              { state: { status: "completed", decisions: [] } },
            ],
    });
    const assistant = createAssistantClient({ transport });
    assistant.open("thr_demo");
    return assistant;
  }, [t]);
  // The product's own words come from its configuration, in each language it writes (ADR 0538 decision 31).
  const config = {
    identity: {
      name: { en: en(K.name), ar: ar(K.name) },
      avatar: { kind: "mark" },
      greeting: { en: en(K.greeting), ar: ar(K.greeting) },
      starters: [
        { prompt: { en: en(K.starter_late), ar: ar(K.starter_late) } },
        { prompt: { en: en(K.starter_refund), ar: ar(K.starter_refund) } },
      ],
      disclosure: { label: { en: en(K.disclosure), ar: ar(K.disclosure) }, onEveryDraft: true },
      languages: { supported: ["en", "ar"], default: "en", detectPerMessage: false },
    },
  } as unknown as AssistantPublicConfig;
  return (
    <AssistantProvider client={client} config={config}>
      <div className="grid h-128 w-full grid-rows-[auto_1fr_auto] gap-3">
        <AssistantStatus />
        <AssistantThread className="overflow-auto" />
        <AssistantComposer />
      </div>
    </AssistantProvider>
  );
}
