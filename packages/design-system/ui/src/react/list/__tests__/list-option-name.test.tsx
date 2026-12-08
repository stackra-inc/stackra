/**
 * Stackra file contract:
 * Purpose: proves a selecting web List names each option by its `label`, else by all of its visible text, even when
 *          the app draws the row's parts with `Text` (STA-3614): no option is `aria-labelledby` its first `Text`, so a
 *          screen reader hears the state, the plan and the counts too, and no two elements share an id.
 * Boundary: jsdom with the real HeroUI ListBox and React Aria; names are computed by Testing Library
 *           (dom-accessibility-api), the way axe's `label-content-name-mismatch` reads them.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); WCAG 2.2 SC 2.5.3 and 4.1.2; STA-3614.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import type { ListItemData } from "#contracts/types/list-item-data.type";
import { List } from "#react/list/list";
import { Text } from "#react/text/text";

/** Two console rows drawn the way the operator console draws them: every part a `Text`. */
const ROWS: readonly ListItemData[] = [
  {
    id: "walk",
    title: <Text>Walk Studio</Text>,
    description: <Text>Pro plan, 12 members</Text>,
    endContent: <Text>Active</Text>,
  },
  {
    id: "dune",
    title: <Text>Dune Labs</Text>,
    description: <Text>Free plan, 3 members</Text>,
    endContent: <Text>Suspended</Text>,
  },
];

/** Every id on the page, to prove no two elements share one. */
const ids = () => [...document.querySelectorAll("[id]")].map((element) => element.id);

describe("List option names (web, STA-3614)", () => {
  it("names an option by all of its visible text, not by its first Text", () => {
    render(<List label="Organisations" items={ROWS} selectionMode="single" />);
    const [walk, dune] = screen.getAllByRole("option");
    expect(walk?.hasAttribute("aria-labelledby")).toBe(false);
    expect(dune?.hasAttribute("aria-labelledby")).toBe(false);
    // The name holds the state, the plan and the counts, not only "Walk Studio".
    expect(screen.getByRole("option", { name: /Walk Studio.*Pro plan, 12 members.*Active/u })).toBe(
      walk,
    );
    expect(screen.getByRole("option", { name: /Dune Labs.*Suspended/u })).toBe(dune);
    expect(new Set(ids()).size).toBe(ids().length);
  });

  it("names an option by its label when it has one, which no Text inside overrides", () => {
    const labelled = ROWS.map((row, index) => ({
      ...row,
      label: index === 0 ? "Walk Studio, Active, Pro plan, 12 members" : "Dune Labs, Suspended",
    }));
    render(<List label="Organisations" items={labelled} selectionMode="multiple" />);
    const walk = screen.getByRole("option", { name: "Walk Studio, Active, Pro plan, 12 members" });
    expect(walk.hasAttribute("aria-labelledby")).toBe(false);
    expect(walk.getAttribute("aria-label")).toBe("Walk Studio, Active, Pro plan, 12 members");
    expect(screen.getByRole("option", { name: "Dune Labs, Suspended" })).toBeTruthy();
  });

  it("still types ahead by the title when it is text", () => {
    render(
      <List
        label="Recent"
        items={[{ id: "a", title: "Alpha", description: <Text>First</Text> }]}
        selectionMode="single"
      />,
    );
    const option = screen.getByRole("option", { name: /Alpha/u });
    expect(option.hasAttribute("aria-labelledby")).toBe(false);
    expect(option.hasAttribute("aria-describedby")).toBe(false);
  });
});
