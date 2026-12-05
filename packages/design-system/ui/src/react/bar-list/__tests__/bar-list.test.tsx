/**
 * Stackra file contract:
 * Purpose: proves the web BarList is a named list ranked by value, each row's text its label and formatted value, the
 *          bar hidden and sized with a logical width, and a row with `href` linking its label; items named with the
 *          deprecated `key` draw exactly as with `id` and warn once (STA-3297).
 * Boundary: jsdom.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { BarList } from "#react/bar-list/bar-list";

/** The rows' text of a BarList drawn with `items`, unmounted again. */
const rowTexts = (items: Parameters<typeof BarList>[0]["items"]) => {
  const { unmount } = render(<BarList label="Cities" items={items} />);
  const text = screen.getAllByRole("listitem").map((row) => row.textContent);
  unmount();
  return text;
};

describe("BarList (web)", () => {
  it("ranks the rows, writes the values and sizes the bars", () => {
    const { container } = render(
      <BarList
        label="Sales by city"
        valueFormat={{ maximumFractionDigits: 0 }}
        items={[
          { id: "jed", label: "Jeddah", value: 4200 },
          { id: "ruh", label: "Riyadh", value: 8400, href: "/cities/riyadh" },
        ]}
      />,
    );
    const rows = screen.getAllByRole("listitem");
    expect(screen.getByRole("list", { name: "Sales by city" })).toBeTruthy();
    expect(rows.map((row) => row.textContent)).toEqual(["Riyadh8,400", "Jeddah4,200"]);
    expect(screen.getByRole("link", { name: "Riyadh" }).getAttribute("href")).toBe(
      "/cities/riyadh",
    );
    const bars = container.querySelectorAll<HTMLElement>("li > div > span[aria-hidden]");
    expect([...bars].map((bar) => bar.style.width)).toEqual(["100%", "50%"]);
  });

  it("draws items named with the deprecated key exactly as with id, and warns once (STA-3297)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const withKey = rowTexts([
      { key: "jed", label: "Jeddah", value: 1 },
      { key: "ruh", label: "Riyadh", value: 2 },
    ]);
    const withId = rowTexts([
      { id: "jed", label: "Jeddah", value: 1 },
      { id: "ruh", label: "Riyadh", value: 2 },
    ]);
    expect(withKey).toEqual(withId);
    expect(
      warn.mock.calls.filter(([message]) => String(message).includes("BarList item's `key`")),
    ).toHaveLength(1);
    warn.mockRestore();
  });
});
