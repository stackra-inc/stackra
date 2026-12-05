/**
 * Stackra file contract:
 * Purpose: proves `DecisionCard` draws a decision as an approval titled by its preview (or by its kind's words), with
 *          the preview's lines, its amount in the reader's currency format and its field changes, the minutes left and
 *          whether it can be undone; answers approve, change with the note, and reject with the decision's token;
 *          disables its buttons while pending; and reads in Arabic, right to left.
 * Boundary: jsdom with real HeroUI, React Aria and `@stackra/i18n`; `onDecide` is a spy.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022; ADR 0538 (decisions 23, 24 and 44).
 */
// @vitest-environment jsdom
import type { DecisionRequest } from "@stackra/ai/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { DecisionCard } from "#react/decision-card/decision-card";

/** The shared fixture's parts this file uses. */
const { renderIn } = ASSISTANT_FIXTURE;

/** A refund waiting for the person. */
const REFUND: DecisionRequest = {
  kind: "approval",
  token: "apr_1",
  expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
  undoable: false,
  preview: {
    title: "Refund order 1042",
    lines: ["Return the money to the card"],
    amount: { value: "40.50", currency: "SAR" },
    diff: [{ path: "status", before: "paid", after: "refunded" }],
  },
};

afterEach(() => {
  cleanup();
});

describe("DecisionCard", () => {
  it("draws the preview, the amount, the change, the time left and undo", async () => {
    await renderIn("en", <DecisionCard decision={REFUND} onDecide={vi.fn(() => true)} />);
    expect(screen.getByRole("region", { name: "Refund order 1042" })).toBeTruthy();
    expect(screen.getByText("Return the money to the card")).toBeTruthy();
    expect(screen.getByText(/40\.50/)).toBeTruthy();
    expect(screen.getByText("paid → refunded")).toBeTruthy();
    expect(screen.getByText("Expires in 10 minutes")).toBeTruthy();
    expect(screen.getByText("This can't be undone.")).toBeTruthy();
  });

  it("answers approve, change with a note, and reject with its token", async () => {
    const onDecide = vi.fn(() => true);
    await renderIn("en", <DecisionCard decision={REFUND} onDecide={onDecide} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onDecide).toHaveBeenLastCalledWith({ token: "apr_1", decision: "approve" });
    fireEvent.click(screen.getByRole("button", { name: "Deny" }));
    expect(onDecide).toHaveBeenLastCalledWith({ token: "apr_1", decision: "reject" });
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Refund half" } });
    fireEvent.click(screen.getByRole("button", { name: "Send change" }));
    expect(onDecide).toHaveBeenLastCalledWith({
      token: "apr_1",
      decision: "change",
      note: "Refund half",
    });
  });

  it("is titled by its kind without a preview, and disabled while pending", async () => {
    const { preview: _preview, ...bare } = REFUND;
    await renderIn(
      "en",
      <DecisionCard decision={{ ...bare, kind: "plan" }} onDecide={vi.fn(() => true)} isPending />,
    );
    expect(screen.getByRole("region", { name: "Approve this plan" })).toBeTruthy();
    const approve = screen.getByRole("button", { name: "Approve" });
    expect(
      approve.hasAttribute("disabled") || approve.getAttribute("aria-disabled") === "true",
    ).toBe(true);
  });

  it("reads in Arabic, right to left", async () => {
    const { preview: _preview, ...bare } = REFUND;
    await renderIn(
      "ar",
      <DecisionCard decision={{ ...bare, kind: "budget" }} onDecide={vi.fn(() => true)} />,
    );
    const card = screen.getByRole("region", { name: "وافق على هذا الإنفاق" });
    expect(card.closest("[dir=rtl]")).toBeTruthy();
  });
});
