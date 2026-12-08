/**
 * Stackra file contract:
 * Purpose: proves the web ViewerStack: nothing while nobody else is here; up to three named avatars and a "+N" count
 *          read as "N more people" under the stack's name; the counts of the people viewing and editing as text; and
 *          the caller's own name, limit and root props.
 * Boundary: jsdom with real HeroUI; English words from the catalogue.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3799 (the viewer stack).
 */
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";

import { ViewerStack } from "#react/viewer-stack/viewer-stack";

const VIEWERS = [
  { id: "1", name: "Sara Ali", isEditing: true },
  { id: "2", name: "ليلى أحمد" },
  { id: "3", name: "Omar Khaled" },
  { id: "4", name: "Mona Saleh" },
  { id: "5", name: "Alan Turing" },
];

describe("ViewerStack (web)", () => {
  it("draws nothing while nobody else is here", () => {
    const { container } = render(<ViewerStack viewers={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("shows three named avatars, the rest as a count, and the counts of viewing and editing", () => {
    const { container } = render(<ViewerStack viewers={VIEWERS} />);
    const group = screen.getByRole("group", { name: "Also viewing" });
    expect(
      within(group)
        .getAllByRole("img")
        .map((node) => node.getAttribute("aria-label")),
    ).toEqual(["Sara Ali", "ليلى أحمد", "Omar Khaled", "2 more people"]);
    expect(container.textContent).toContain("⁨5 viewing⁩ · ⁨1 editing⁩");
  });

  it("leaves out the editing count while nobody edits, and takes its own name, limit and root props", () => {
    const { container } = render(
      <ViewerStack
        viewers={VIEWERS.slice(1)}
        max={2}
        label="On this invoice"
        className="mine"
        data-testid="viewers"
      />,
    );
    const group = screen.getByRole("group", { name: "On this invoice" });
    expect(within(group).getAllByRole("img")).toHaveLength(3);
    expect(container.textContent).toContain("⁨4 viewing⁩");
    expect(container.textContent).not.toContain("editing");
    expect(screen.getByTestId("viewers").className).toContain("mine");
  });
});
