/**
 * Stackra file contract:
 * Purpose: proves the web ScopeLine is a region that lists what was checked, not checked and changed under their own
 *          words, leaves an empty list out, draws nothing when all three are empty, and keeps each item in its own
 *          direction right to left.
 *          Equal items get distinct keys (review L12).
 * Boundary: jsdom with real React Aria; the locale comes from React Aria's `I18nProvider`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 10 and 44); ADR 0022 (test placement); WCAG 2.2 SC 1.3.1.
 */
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import { ScopeLine } from "#react/scope-line/scope-line";

describe("ScopeLine (web)", () => {
  it("lists each group under its words and leaves an empty one out", () => {
    render(<ScopeLine checked={["Orders", "Shipments"]} notChecked={["Returns"]} changed={[]} />);
    const line = screen.getByRole("region", { name: "What was checked" });
    expect(line.getAttribute("data-slot")).toBe("scope-line");
    expect(within(line).getByText("Checked")).toBeTruthy();
    expect(within(line).getByText("Shipments")).toBeTruthy();
    expect(within(line).getByText("Not checked")).toBeTruthy();
    expect(within(line).queryByText("Changed")).toBeNull();
  });

  it("draws nothing when all three are empty", () => {
    const { container } = render(<ScopeLine checked={[]} notChecked={[]} changed={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("keeps each item in its own direction right to left", () => {
    render(
      <I18nProvider locale="ar">
        <ScopeLine
          label="ما تمّت مراجعته"
          checked={["الطلبات"]}
          notChecked={[]}
          changed={["الطلب 1042"]}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("region", { name: "ما تمّت مراجعته" })).toBeTruthy();
    expect(screen.getByText("الطلبات").getAttribute("dir")).toBe("auto");
  });

  it("draws two equal items with distinct keys", () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ScopeLine checked={["Orders", "Orders"]} notChecked={[]} changed={[]} />);
    expect(screen.getAllByText("Orders")).toHaveLength(2);
    expect(warn.mock.calls.some((call) => String(call[0]).includes("same key"))).toBe(false);
    warn.mockRestore();
  });
});
