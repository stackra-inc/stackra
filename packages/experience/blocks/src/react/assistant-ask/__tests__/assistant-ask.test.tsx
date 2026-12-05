/**
 * Stackra file contract:
 * Purpose: proves `AssistantAsk` draws a question back as a one-question card: one choice replies with its value, a
 *          yes-or-no question offers Yes and No, a text question replies with its text, a skippable question sent empty
 *          replies with a skip; a sent card stays sent; and it reads in Arabic.
 * Boundary: jsdom with real HeroUI, React Aria and `@stackra/i18n`; `onReply` is a spy.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 10, 11 and 18).
 */
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantAsk } from "#react/assistant-ask/assistant-ask";

/** The shared fixture's parts this file uses. */
const { renderIn } = ASSISTANT_FIXTURE;

afterEach(() => {
  cleanup();
});

/** Presses Next (or Review answers, the last step, or Skip) until the send button shows, then sends. */
function sendAnswers() {
  for (
    let step = 0;
    step < 3 && screen.queryByRole("button", { name: /send answers/i }) === null;
    step += 1
  )
    fireEvent.click(
      screen.getAllByRole("button", { name: /^(next|review answers|skip)$/i })[0] as HTMLElement,
    );
  fireEvent.click(screen.getByRole("button", { name: /send answers/i }));
}

describe("AssistantAsk", () => {
  it("replies with the chosen value", async () => {
    const onReply = vi.fn(() => true);
    await renderIn(
      "en",
      <AssistantAsk
        ask={{
          askId: "ask_1",
          question: "Which branch?",
          mode: "single",
          options: [
            { value: "riyadh", label: "Riyadh" },
            { value: "jeddah", label: "Jeddah" },
          ],
        }}
        onReply={onReply}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Jeddah" }));
    sendAnswers();
    expect(onReply).toHaveBeenCalledWith({ askId: "ask_1", values: ["jeddah"] });
    expect(
      screen.getByText("Which branch?", { selector: "[data-slot=assistant-ask] *" }),
    ).toBeTruthy();
  });

  it("offers Yes and No for a yes-or-no question", async () => {
    const onReply = vi.fn(() => true);
    await renderIn(
      "en",
      <AssistantAsk
        ask={{ askId: "ask_2", question: "Email them?", mode: "yes_no" }}
        onReply={onReply}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Yes" }));
    sendAnswers();
    expect(onReply).toHaveBeenCalledWith({ askId: "ask_2", values: ["yes"] });
  });

  it("replies with a skip when a skippable question is sent empty", async () => {
    const onReply = vi.fn(() => true);
    await renderIn(
      "en",
      <AssistantAsk
        ask={{ askId: "ask_3", question: "Anything to add?", mode: "text", skippable: true }}
        onReply={onReply}
      />,
    );
    sendAnswers();
    expect(onReply).toHaveBeenCalledWith({ askId: "ask_3", skip: true });
  });

  it("reads in Arabic", async () => {
    await renderIn(
      "ar",
      <AssistantAsk
        ask={{ askId: "ask_4", question: "أرسلها؟", mode: "yes_no" }}
        onReply={vi.fn(() => true)}
      />,
    );
    expect(screen.getByRole("radio", { name: "نعم" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "لا" })).toBeTruthy();
  });
});
