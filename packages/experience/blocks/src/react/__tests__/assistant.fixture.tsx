/**
 * Stackra file contract:
 * Purpose: the shared fixture of the `./assistant` tests: a headless client over the kit's mock transport with a
 *          scripted answer (text, sources, reasoning and, when asked, a parked decision), a public configuration with a
 *          product name, greeting and starters in English and Arabic, and `renderIn(locale, node)`, which mounts a block
 *          under the real `@stackra/i18n` provider (with this package's and `@stackra/ui`'s catalogues for the locale)
 *          and React Aria's locale (and a container that binds the web document `Renderer`), so a test reads the Arabic
 *          words and the right-to-left direction a reader gets.
 * Boundary: test support only (ADR 0022 allows a fixture beside the tests); no network, no model: the mock transport
 *           answers in process (ADR 0538 decision 39).
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 31, 36 and 39); ADR 0403 (seven languages).
 */
import { createAssistantClient, createMockTransport } from "@stackra/ai/client";
import type { AssistantClient, MockOutput, MockTransport } from "@stackra/ai/client";
import type { AssistantPublicConfig, DecisionRequest } from "@stackra/ai/contracts";
import { AssistantProvider } from "@stackra/ai/hooks";
import { buildConfig } from "@stackra/config";
import { Container } from "@stackra/container";
import type { Token } from "@stackra/container";
import { ContainerProvider } from "@stackra/container/react";
import { Renderer } from "@stackra/experience/contracts";
import { ReactRendererDriver } from "@stackra/experience/react";
import { I18nConfig } from "@stackra/i18n";
import type { Locale } from "@stackra/i18n";
import { I18nProvider } from "@stackra/i18n/react";
import arUi from "@stackra/ui/assets/lang/ar/ui.json";
import enUi from "@stackra/ui/assets/lang/en/ui.json";
import { render } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { I18nProvider as AriaI18nProvider } from "react-aria-components";

import arBlocks from "../../../assets/lang/ar/blocks.json";
import enBlocks from "../../../assets/lang/en/blocks.json";

/** The catalogues of each locale under test, merged by namespace as gen's `loadMessages` does. */
const MESSAGES = Object.freeze({
  en: { blocks: enBlocks, ui: enUi },
  ar: { blocks: arBlocks, ui: arUi },
});

/** A decision the scripted run parks on. */
const DECISION = {
  kind: "approval",
  token: "apr_1",
  expiresAt: "2999-01-01T00:00:00Z",
  undoable: true,
  preview: { title: "Refund order 1042", lines: ["Amount: 40.00 SAR"] },
} as const satisfies DecisionRequest;

/** The scripted answer: reasoning, text and a source, then the run completes. */
const ANSWER: readonly MockOutput[] = Object.freeze([
  { chunk: { type: "start" } },
  { chunk: { type: "reasoning-start", id: "r" } },
  { chunk: { type: "reasoning-delta", id: "r", delta: "Read the order" } },
  { chunk: { type: "reasoning-end", id: "r" } },
  { chunk: { type: "text-start", id: "t" } },
  { chunk: { type: "text-delta", id: "t", delta: "Order 1042 ships tomorrow." } },
  { chunk: { type: "text-end", id: "t" } },
  {
    chunk: {
      type: "source-url",
      sourceId: "s1",
      url: "https://example.com/orders/1042",
      title: "Order 1042",
    },
  },
  { chunk: { type: "finish" } },
  { state: { status: "completed", decisions: [] } },
]);

/** The scripted answer that ends parked on `DECISION`. */
const ANSWER_WITH_DECISION: readonly MockOutput[] = Object.freeze([
  ...ANSWER.slice(0, -1),
  {
    state: {
      status: "waiting_approval",
      decisions: [
        { ...DECISION, preview: { ...DECISION.preview, lines: [...DECISION.preview.lines] } },
      ],
    },
  },
]);

/** The product's public configuration, as much of it as the widget reads. */
const CONFIG = {
  identity: {
    name: { en: "Sage", ar: "حكيم" },
    avatar: { kind: "mark" },
    greeting: { en: "Hi, ask me about your orders.", ar: "مرحبًا، اسألني عن طلباتك." },
    starters: [
      { prompt: { en: "Which orders are late?", ar: "ما الطلبات المتأخرة؟" } },
      { route: "/settings", prompt: { en: "Change my password" } },
    ],
    disclosure: { label: { en: "Sage can be wrong.", ar: "قد يخطئ حكيم." }, onEveryDraft: true },
    languages: { supported: ["en", "ar"], default: "en", detectPerMessage: false },
  },
  placement: {
    surface: "panel",
    launcher: { kind: "pill", position: "end-bottom", shortcut: null, showPending: true },
    panel: { width: 400, maxWidth: 640, side: "end", modal: false },
    native: { detents: [0.6, 0.92] },
    showSteps: true,
    showModel: false,
    commandPalette: false,
    publicMode: false,
  },
} as unknown as AssistantPublicConfig;

/**
 * A client whose server answers each `send` with `answer`.
 *
 * @example
 * const { client } = ASSISTANT_FIXTURE.scripted(ASSISTANT_FIXTURE.answerWithDecision);
 */
function scriptedAssistant(answer: readonly MockOutput[] = ANSWER): {
  readonly client: AssistantClient;
  readonly transport: MockTransport;
  readonly heard: unknown[];
} {
  const heard: unknown[] = [];
  const transport = createMockTransport({
    respond: (message) => {
      heard.push(message);
      return message.type === "send" ? answer : [];
    },
  });
  const client = createAssistantClient({ transport });
  client.open("thr_1");
  return { client, transport, heard };
}

/**
 * Mounts `node` under the real i18n provider and React Aria's locale for `locale`.
 *
 * @example
 * const view = await ASSISTANT_FIXTURE.renderIn("ar", <AssistantStatus />);
 */
async function renderIn(locale: "en" | "ar", node: ReactNode): Promise<ReturnType<typeof render>> {
  const container = await Container.create(
    [{ member: "blocks", config: [{ key: "i18n", provide: I18nConfig, override: I18nConfig }] }],
    {
      overrides: new Map<Token, object>([
        [I18nConfig, buildConfig(I18nConfig)],
        [Renderer, new ReactRendererDriver()],
      ]),
    },
  );
  return render(
    <ContainerProvider container={container}>
      <I18nProvider locale={locale as Locale} messages={MESSAGES[locale]}>
        <AriaI18nProvider locale={locale}>
          <div dir={locale === "ar" ? "rtl" : "ltr"}>{node}</div>
        </AriaI18nProvider>
      </I18nProvider>
    </ContainerProvider>,
  );
}

/**
 * `node` under `AssistantProvider` for `client`, with the fixture's configuration unless another is given.
 *
 * @example
 * await ASSISTANT_FIXTURE.renderIn("en", ASSISTANT_FIXTURE.withAssistant(client, <AssistantThread />));
 */
function withAssistant(
  client: AssistantClient,
  node: ReactNode,
  config: AssistantPublicConfig | undefined = CONFIG,
  pageContext?: Parameters<typeof AssistantProvider>[0]["pageContext"],
): ReactElement {
  return (
    <AssistantProvider client={client} config={config} pageContext={pageContext}>
      {node}
    </AssistantProvider>
  );
}

/** The fixture: its scripts and configuration, and the helpers that build a client and mount a block. */
export const ASSISTANT_FIXTURE = Object.freeze({
  decision: DECISION,
  answer: ANSWER,
  answerWithDecision: ANSWER_WITH_DECISION,
  config: CONFIG,
  scripted: scriptedAssistant,
  renderIn,
  withAssistant,
});
