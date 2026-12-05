/**
 * Stackra file contract:
 * Purpose: proves `AnswerActions` never hands an unsafe model-chosen `navigate` target to the host: an app path opens;
 *          an `https:` URL opens only on the host's allow-list and shows its destination beside the label (so a
 *          label that does not match its target cannot hide it); `javascript:`, `data:`, `//host`, `/\host` and an
 *          `https:` URL off the list draw no button; and the catalogue schema already drops such a block, which the
 *          renderer shows as "part not shown".
 *          A record opens only by its handle, and a page action only when the page offers it (review L-R5).
 * Boundary: jsdom with real HeroUI, React Aria, `@stackra/i18n` and the web document renderer; the host is spies.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 21 and 22, amendment of 2026-12-05).
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AnswerActions } from "#react/answer-blocks/answer-actions";
import { AnswerBlocks } from "#react/answer-blocks/answer-blocks";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

/** The shared fixture's parts this file uses. */
const { renderIn } = ASSISTANT_FIXTURE;

afterEach(() => {
  cleanup();
});

/** Mounts the actions with a host that allows one external origin. */
async function mount(targets: readonly string[]) {
  const navigate = vi.fn();
  await renderIn(
    "en",
    <AssistantHostContext.Provider
      value={{ navigate, allowedOrigins: ["https://help.example.com"] }}
    >
      <AnswerActions
        items={targets.map((target, index) => ({
          label: `Open order ${index}`,
          action: "navigate" as const,
          target,
        }))}
      />
    </AssistantHostContext.Provider>,
  );
  return navigate;
}

describe("AnswerActions navigate", () => {
  it("opens an app path", async () => {
    const navigate = await mount(["/orders/1042"]);
    fireEvent.click(screen.getByRole("button", { name: "Open order 0" }));
    expect(navigate).toHaveBeenCalledWith("/orders/1042");
  });

  it.each([
    "javascript:fetch('//x/'+document.cookie)",
    "data:text/html,<script>alert(1)</script>",
    "//evil.example/login",
    "/\\evil.example/login",
    "https://evil.example/login",
  ])("draws no button for %s", async (target) => {
    const navigate = await mount([target]);
    expect(screen.queryByRole("button")).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("shows the destination of an allowed external link, so a mismatched label cannot hide it", async () => {
    const navigate = await mount(["https://help.example.com/refunds"]);
    const button = screen.getByRole("button", { name: /Open order 0/ });
    expect(button.textContent).toContain("opens help.example.com");
    fireEvent.click(button);
    expect(navigate).toHaveBeenCalledWith("https://help.example.com/refunds");
  });

  it("is dropped by the catalogue schema before it is drawn", async () => {
    await renderIn(
      "en",
      <AssistantHostContext.Provider value={{ navigate: vi.fn() }}>
        <AnswerBlocks
          part={{
            v: 1,
            catalogue: "1.0",
            blocks: [
              {
                block: "answer.actions",
                props: {
                  items: [
                    { label: "Open order", action: "navigate", target: "javascript:alert(1)" },
                  ],
                },
              },
            ],
          }}
        />
      </AssistantHostContext.Provider>,
    );
    expect(screen.queryByRole("button", { name: "Open order" })).toBeNull();
    expect(document.querySelector("[data-slot=answer-not-shown]")).toBeTruthy();
  });

  it("opens a record only by its handle, and runs only a page action the page offers", async () => {
    const openRecord = vi.fn();
    const runPageAction = vi.fn();
    await renderIn(
      "en",
      <AssistantHostContext.Provider
        value={{ openRecord, runPageAction, pageActions: ["orders.export"] }}
      >
        <AnswerActions
          items={[
            { label: "Open by id", action: "open_record", target: "ord_9f2" },
            { label: "Open by handle", action: "open_record", target: "r2" },
            { label: "Unknown action", action: "page_action", target: "orders.delete_all" },
            { label: "Export", action: "page_action", target: "orders.export" },
          ]}
        />
      </AssistantHostContext.Provider>,
    );
    expect(screen.queryByRole("button", { name: "Open by id" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Unknown action" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open by handle" }));
    expect(openRecord).toHaveBeenCalledWith("r2");
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(runPageAction).toHaveBeenCalledWith("orders.export");
  });
});
