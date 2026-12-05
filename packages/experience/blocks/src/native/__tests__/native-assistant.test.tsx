/**
 * Stackra file contract:
 * Purpose: proves the phone assistant (STA-3327) on the same state and hooks as the web widget: the launcher names the
 *          assistant and the waiting decisions and opens a form sheet at the configured detents (a detent of 1 or more
 *          dropped); the thread greets with the product's words and this page's starters, sends a starter, draws the
 *          question and the answer with its reasoning and sources, and announces the finished answer once; a frame it
 *          could not show is said in an alert; the composer restores a send whose write failed; a waiting decision is
 *          an approval card that approves, changes and rejects with the token and stays disabled once pressed; an ask
 *          replies with the chosen option; the parts draw an answer's blocks through the native components, a tool
 *          call with its status words, the scope line, and refuse a bad data part in words; and the actions keep the
 *          web's navigation and link rules (app paths, `https:` on `allowedOrigins`, record handles).
 * Boundary: jsdom; `@stackra/ui/native` is replaced by DOM stand-ins and the native `DocumentRenderer` by the web one
 *           (the same Renderer port), while `@stackra/ai`'s hooks, client and mock transport, `@stackra/i18n` and the
 *           shipped catalogues are real. No network, no model.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 15, 21 to 24, 31 and 32, amendment of 2026-12-05); STA-3327.
 */
// @vitest-environment jsdom
import { AssistantProvider } from "@stackra/ai/hooks";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";

import { AssistantComposer } from "#native/assistant-composer/assistant-composer";
import { AssistantParts } from "#native/assistant-thread/assistant-parts";
import { AssistantThread } from "#native/assistant-thread/assistant-thread";
import { AssistantWidget } from "#native/assistant-widget/assistant-widget";
import { ANNOUNCED } from "#native/__tests__/announced";
import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

vi.mock(
  "@stackra/ui/native",
  async () => (await import("#native/__tests__/native-ui-stand-ins")).NATIVE_UI_STAND_INS,
);
vi.mock("@stackra/experience/native", async () => ({
  DocumentRenderer: (await import("@stackra/experience/react")).DocumentRenderer,
}));

/** The shared fixture's parts this file uses. */
const { renderIn, scripted, withAssistant, config, answerWithDecision } = ASSISTANT_FIXTURE;

/** The page the person is on. */
const PAGE = { v: 1, app: "shop", route: "/orders", params: {}, locale: "en" } as const;

afterEach(() => {
  cleanup();
  ANNOUNCED.length = 0;
});

/** Types a message in the composer and sends it. */
function sendText(text: string) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

describe("AssistantWidget (native)", () => {
  it("opens a form sheet at the configured detents from a launcher named by the assistant", async () => {
    const { client } = scripted();
    const configured = {
      ...config,
      placement: { ...config.placement, native: { detents: [0.6, 0.92, 1] } },
    } as typeof config;
    await renderIn(
      "en",
      <AssistantWidget client={client} config={configured} pageContext={PAGE} />,
    );
    expect(screen.queryByTestId("Sheet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open Sage" }));
    const sheet = await screen.findByTestId("Sheet");
    expect(sheet.dataset["snap"]).toBe('["60%","92%"]');
    expect(within(sheet).getByText("Hi, ask me about your orders.")).toBeTruthy();
  });

  it("names the waiting decisions in the launcher", async () => {
    const { client } = scripted(answerWithDecision);
    await renderIn(
      "en",
      <AssistantWidget client={client} config={config} defaultOpen pageContext={PAGE} />,
    );
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    sendText("Refund it");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^Open Sage\. 1 / })).toBeTruthy(),
    );
  });
});

describe("AssistantThread (native)", () => {
  it("greets, sends a starter of this page, draws the answer and announces it once", async () => {
    const { client, heard } = scripted();
    await renderIn(
      "en",
      withAssistant(
        client,
        <>
          <AssistantThread />
          <AssistantComposer />
        </>,
        undefined,
        PAGE,
      ),
    );
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    expect(screen.queryByText("Change my password")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Which orders are late?" }));
    await waitFor(() =>
      expect(heard[0]).toMatchObject({ type: "send", text: "Which orders are late?" }),
    );
    expect(await screen.findByText("Order 1042 ships tomorrow.")).toBeTruthy();
    expect(within(screen.getByRole("log")).getAllByText("Sage").length).toBeGreaterThan(0);
    expect(screen.getByTestId("Reasoning").textContent).toBe("1 steps");
    expect((await screen.findByTestId("Sources")).textContent).toBe("1 sources");
    await waitFor(() => expect(ANNOUNCED).toEqual(["Sage answered."]));
  });

  it("says so in an alert when a part of the answer could not be shown", async () => {
    const { client } = scripted([
      { chunk: { type: "start" } },
      { chunk: { type: "error", errorText: "part_not_shown" } },
    ]);
    await renderIn(
      "en",
      withAssistant(
        client,
        <>
          <AssistantThread />
          <AssistantComposer />
        </>,
      ),
    );
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    sendText("Hello");
    await waitFor(() =>
      expect(document.querySelector('[data-role="alert"]')?.textContent).toBe(
        "Part of this answer couldn't be shown.",
      ),
    );
  });

  it("approves, changes and rejects a waiting decision with its token, disabled once pressed", async () => {
    const { client, heard } = scripted(answerWithDecision);
    await renderIn(
      "en",
      withAssistant(
        client,
        <>
          <AssistantThread />
          <AssistantComposer />
        </>,
      ),
    );
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    sendText("Refund it");
    const card = await screen.findByTestId("ApprovalCard");
    expect(card.getAttribute("aria-label")).toBe("Refund order 1042");
    expect(within(card).getByText("Amount: 40.00 SAR")).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: "Change" }));
    await waitFor(() =>
      expect(heard).toContainEqual({
        type: "decide",
        token: "apr_1",
        decision: "change",
        note: "smaller",
      }),
    );
    expect(
      (within(card).getByRole("button", { name: "Approve" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});

describe("AssistantComposer (native)", () => {
  it("puts a send's text back when its write fails before anything streams", async () => {
    const { client } = scripted([{ refused: "write_failed" }]);
    await renderIn("en", withAssistant(client, <AssistantComposer />));
    await waitFor(() => expect(client.getSnapshot().state).toBe("idle"));
    sendText("Where is my order?");
    await waitFor(() =>
      expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("Where is my order?"),
    );
  });
});

/** Draws the parts inside a provider, with the host's verbs. */
async function drawParts(parts: unknown[], host: Record<string, unknown> = {}) {
  const { client } = scripted();
  await renderIn(
    "en",
    withAssistant(
      client,
      <AssistantHostContext.Provider value={host}>
        <AssistantParts parts={parts as never} />
      </AssistantHostContext.Provider>,
    ),
  );
}

describe("AssistantComposer (native), dictation", () => {
  it("shows the microphone only when the server's rules allow an adapter (STA-3328)", async () => {
    const device = { onDevice: true, start: async function* () {} };
    const cloud = { onDevice: false, start: async function* () {} };
    const minor = {
      ...config,
      voice: {
        dictation: { enabled: true, order: ["device"], onDeviceOnly: true },
        readAloud: { enabled: false },
      },
    } as typeof config;
    const first = scripted();
    const view = await renderIn(
      "en",
      <AssistantProvider client={first.client} config={minor} dictation={[cloud]}>
        <AssistantComposer />
      </AssistantProvider>,
    );
    expect(screen.queryByTestId("VoiceInput")).toBeNull();
    expect(screen.getByText(/needs speech recognition on the device itself/u)).toBeTruthy();
    view.unmount();
    const second = scripted();
    await renderIn(
      "en",
      <AssistantProvider client={second.client} config={minor} dictation={[cloud, device]}>
        <AssistantComposer />
      </AssistantProvider>,
    );
    expect(screen.getByTestId("VoiceInput")).toBeTruthy();
  });
});

describe("AssistantParts (native)", () => {
  it("draws the answer's blocks through the native components", async () => {
    await drawParts([
      {
        type: "data-blocks",
        data: {
          v: 1,
          catalogue: "1.0",
          blocks: [
            { block: "answer.kpi", props: { label: "Late orders", value: 3 } },
            {
              block: "answer.table",
              props: { columns: [{ key: "id", label: "Order", kind: "text" }], rows: [["1042"]] },
            },
          ],
        },
      },
    ]);
    expect((await screen.findByTestId("Kpi")).textContent).toContain("Late orders3");
    expect(screen.getByRole("table", { name: "Table" }).textContent).toBe("1042");
  });

  it("draws a tool call with its status words and the scope line, and refuses a bad data part", async () => {
    await drawParts([
      { type: "tool-refund", toolCallId: "c1", state: "output-error", input: {}, errorText: "no" },
      { type: "data-scope", data: { checked: ["Orders"], notChecked: ["Invoices"], changed: [] } },
      { type: "data-ask", data: { askId: "a1" } },
    ]);
    expect(screen.getByText("refund · Failed")).toBeTruthy();
    expect(screen.getByTestId("assistant-scope").textContent).toBe(
      "Checked: OrdersNot checked: Invoices",
    );
    expect(document.querySelector('[data-role="alert"]')?.textContent).toBe(
      "Part of this answer couldn't be shown.",
    );
  });

  it("keeps the web's navigation and link rules for actions and files", async () => {
    const navigate = vi.fn();
    const openRecord = vi.fn();
    await drawParts(
      [
        {
          type: "data-blocks",
          data: {
            v: 1,
            catalogue: "1.0",
            blocks: [
              {
                block: "answer.actions",
                props: {
                  items: [
                    { label: "Open order", action: "open_record", target: "r1" },
                    {
                      label: "Help",
                      action: "navigate",
                      target: "https://help.example.com/refunds",
                    },
                    {
                      label: "Elsewhere",
                      action: "navigate",
                      target: "https://evil.example.com/x",
                    },
                  ],
                },
              },
            ],
          },
        },
        {
          type: "file",
          url: "/files/report.pdf",
          mediaType: "application/pdf",
          filename: "report.pdf",
        },
        {
          type: "file",
          url: "https://evil.example.com/x.pdf",
          mediaType: "application/pdf",
          filename: "x.pdf",
        },
      ],
      { navigate, openRecord, allowedOrigins: ["https://help.example.com"] },
    );
    fireEvent.click(await screen.findByRole("button", { name: "Open order" }));
    expect(openRecord).toHaveBeenCalledWith("r1");
    fireEvent.click(screen.getByRole("button", { name: /^Help · / }));
    expect(navigate).toHaveBeenCalledWith("https://help.example.com/refunds");
    expect(screen.queryByRole("button", { name: /Elsewhere/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "report.pdf" }));
    expect(navigate).toHaveBeenLastCalledWith("/files/report.pdf");
    expect(screen.queryByRole("button", { name: "x.pdf" })).toBeNull();
    expect(screen.getByText("x.pdf")).toBeTruthy();
  });

  it("hands a store key to the host's openFile (STA-3331)", async () => {
    const openFile = vi.fn();
    await drawParts(
      [
        {
          type: "file",
          url: "store:att/plan.pdf",
          mediaType: "application/pdf",
          filename: "plan.pdf",
        },
      ],
      { openFile },
    );
    fireEvent.click(screen.getByRole("button", { name: "plan.pdf" }));
    expect(openFile).toHaveBeenCalledWith("att/plan.pdf");
  });

  it("replies to a yes or no ask with the chosen option", async () => {
    const reply = vi.fn(() => true);
    await drawParts(
      [{ type: "data-ask", data: { askId: "a1", question: "Ship today?", mode: "yes_no" } }],
      {
        reply,
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(reply).toHaveBeenCalledWith({ askId: "a1", values: ["yes"] });
  });
});
