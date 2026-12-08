/**
 * Stackra file contract:
 * Purpose: proves the web RequirementStatusChip shows each state's word from the catalogue, names itself
 *          "Status: <word>", carries the state for styling hooks, and takes a caller's word in place of the
 *          catalogue's.
 * Boundary: jsdom with real HeroUI and the English catalogue (no I18nProvider mounted).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735; WCAG 2.2 SC 1.4.1.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { RequirementStatusChip } from "#react/requirement-status-chip/requirement-status-chip";

describe("RequirementStatusChip (web)", () => {
  it.each([
    ["not_started", "Not started"],
    ["in_progress", "In progress"],
    ["waiting_on_store", "Waiting on the store"],
    ["done", "Done"],
  ] as const)("draws %s as %s with its accessible name", (status, word) => {
    render(<RequirementStatusChip status={status} />);
    const chip = screen.getByRole("img", { name: `Status: ${word}` });
    expect(chip.textContent).toContain(word);
    expect(chip.getAttribute("data-status")).toBe(status);
  });

  it("takes the caller's word", () => {
    render(<RequirementStatusChip status="done" label="Approved" />);
    expect(screen.getByRole("img", { name: "Status: Approved" })).toBeTruthy();
  });
});
