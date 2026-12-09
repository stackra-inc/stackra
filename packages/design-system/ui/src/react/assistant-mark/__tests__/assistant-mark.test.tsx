/**
 * Stackra file contract:
 * Purpose: proves the web AssistantMark draws the neutral tile by default, decorative without a label and an image named by its
 *          label; that a product's own mark set once on a `AssistantIdentityProvider` is drawn by every assistant part below it (the
 *          launcher, the panel's head and answers, the inline mark, the made-with marker, the status line); that a
 *          mark's own `mark` wins and a function mark is given its side and state; and that the product's square keeps
 *          the names and stays left to right, at its size, in a right-to-left page.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; STA-3811 (a product's own mark); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import { AiMark } from "#react/ai-mark/ai-mark";
import { AssistantContext } from "#react/hooks/assistant-context";
import { AssistantIdentityProvider } from "#react/hooks/assistant-identity-provider";
import { AssistantLauncher } from "#react/assistant-launcher/assistant-launcher";
import { AssistantMark } from "#react/assistant-mark/assistant-mark";
import { AssistantMarker } from "#react/assistant-marker/assistant-marker";
import { AssistantPanel } from "#react/assistant-panel/assistant-panel";
import { AssistantStatusLine } from "#react/assistant-status-line/assistant-status-line";

/** A product's own mark in these tests: a plain square that fills the mark's box. */
function Tile({ testId = "product-tile" }: { readonly testId?: string }): ReactElement {
  return (
    <svg data-testid={testId} viewBox="0 0 10 10" width="100%" height="100%" aria-hidden>
      <rect width="10" height="10" />
    </svg>
  );
}

/** A slot whose panel is open with `question` (closed without one), answering every task with `answer`. */
function slotOf(question?: string, answer = ""): AssistantSlot {
  return {
    isEnabled: () => true,
    run: (async () => answer) as unknown as AssistantSlot["run"],
    panel: { isOpen: question !== undefined, question, open: vi.fn(), close: vi.fn() },
  };
}

/** Checks that every mark on the page holds the product's tile and none draws the assistant's; returns how many there are. */
function countProductMarks(): number {
  const marks = [...document.querySelectorAll('[data-slot="assistant-mark"]')];
  for (const mark of marks)
    expect(mark.querySelector('[data-testid="product-tile"]')).not.toBeNull();
  expect(document.querySelector('path[fill="var(--assistant-mark)"]')).toBeNull();
  return marks.length;
}

describe("AssistantMark (web)", () => {
  it("draws the neutral tile by default, hidden from assistive technology without a label", () => {
    const { container } = render(<AssistantMark />);
    const mark = container.querySelector('[data-slot="assistant-mark"]');
    expect(mark?.tagName.toLowerCase()).toBe("svg");
    expect(mark?.getAttribute("aria-hidden")).toBe("true");
    expect(mark?.querySelector('path[fill="var(--assistant-mark)"]')).not.toBeNull();
  });

  it("is an image named by its label, and records its state", () => {
    render(<AssistantMark label="AI" status="error" size="lg" />);
    const mark = screen.getByRole("img", { name: "AI" });
    expect(mark.getAttribute("data-status")).toBe("error");
    expect(mark.getAttribute("width")).toBe("28");
  });

  it("draws a product's mark, set once, in every assistant part below the provider", () => {
    render(
      <AssistantIdentityProvider mark={<Tile />}>
        <AssistantContext.Provider value={slotOf()}>
          <AssistantLauncher />
        </AssistantContext.Provider>
        <AiMark kind="changed" label="Changed by your assistant" />
        <AssistantMarker />
        <AssistantStatusLine status="working" />
      </AssistantIdentityProvider>,
    );
    expect(countProductMarks()).toBe(4);
    expect(screen.getByRole("button", { name: "Ask AI" })).toBeTruthy();
    expect(screen.getByText("Made with AI")).toBeTruthy();
  });

  it("lets a mark's own `mark` win, and gives a function mark its side and state", () => {
    const draw = vi.fn(() => <Tile testId="own-tile" />);
    render(
      <AssistantIdentityProvider mark={<Tile />}>
        <AssistantMark mark={draw} label="Assistant" size="lg" status="working" />
      </AssistantIdentityProvider>,
    );
    const mark = screen.getByRole("img", { name: "Assistant" });
    expect(mark.querySelector('[data-testid="own-tile"]')).not.toBeNull();
    expect(screen.queryByTestId("product-tile")).toBeNull();
    expect(draw).toHaveBeenCalledWith({ side: 28, status: "working" });
    expect(mark.getAttribute("data-status")).toBe("working");
  });

  it("names the product's mark by its label, or hides it, as each part asks", () => {
    render(
      <AssistantIdentityProvider mark={<Tile />}>
        <AssistantMark label="Assistant" />
        <AssistantMark />
        <AiMark kind="capable" label="Your assistant can do this" />
        <AiMark kind="generated" label="Generated by AI" isLabelVisible />
      </AssistantIdentityProvider>,
    );
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(
      screen
        .getByRole("img", { name: "Your assistant can do this" })
        .querySelector('[data-testid="product-tile"]'),
    ).not.toBeNull();
    expect(screen.getByText("Generated by AI")).toBeTruthy();
    expect(
      document.querySelectorAll('[data-slot="assistant-mark"][aria-hidden="true"]'),
    ).toHaveLength(2);
  });

  it("keeps the product's square left to right, at its size, in a right-to-left page", () => {
    render(
      <div dir="rtl">
        <AssistantIdentityProvider mark={<Tile />}>
          <AssistantMark label="Assistant" size="sm" />
        </AssistantIdentityProvider>
      </div>,
    );
    const mark = screen.getByRole("img", { name: "Assistant" });
    expect(mark.getAttribute("dir")).toBe("ltr");
    expect([mark.style.width, mark.style.height]).toEqual(["16px", "16px"]);
  });

  it("draws it in the panel's head and beside each answer", async () => {
    render(
      <AssistantIdentityProvider mark={<Tile />}>
        <AssistantContext.Provider value={slotOf("What waits?", "Three orders wait.")}>
          <AssistantPanel />
        </AssistantContext.Provider>
      </AssistantIdentityProvider>,
    );
    await screen.findByText("Three orders wait.");
    expect(countProductMarks()).toBeGreaterThanOrEqual(3);
  });
});
