/**
 * Stackra file contract:
 * Purpose: proves the web ToolCallCard is a region named by the tool, says where the call stands in words (never by
 *          colour alone) with the status in `data-status`, keeps its input and result collapsed until Details opens,
 *          shows a failed call's error under the title, and keeps each value in its own direction right to left.
 * Boundary: jsdom with real HeroUI and React Aria; the locale comes from React Aria's `I18nProvider`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 44); STA-3045; ADR 0022 (test placement); WCAG 2.2 SC 1.4.1, 4.1.2.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import { ToolCallCard } from "#react/tool-call-card/tool-call-card";

/** The input of the call. */
const FIELDS = [{ label: "Status", value: "late" }];

describe("ToolCallCard (web)", () => {
  it("names the call and says where it stands", () => {
    render(<ToolCallCard title="Search orders" status="running" />);
    const card = screen.getByRole("region", { name: "Search orders" });
    expect(card.getAttribute("data-slot")).toBe("tool-call-card");
    expect(card.getAttribute("data-status")).toBe("running");
    expect(screen.getByText("Running…")).toBeTruthy();
  });

  it("keeps the input and the result behind Details", () => {
    render(
      <ToolCallCard title="Search orders" status="done" fields={FIELDS} output="3 orders found" />,
    );
    expect(screen.getByText("Done")).toBeTruthy();
    const details = screen.getByRole("button", { name: "Details" });
    expect(details.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(details);
    expect(details.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("late")).toBeTruthy();
    expect(screen.getByText("3 orders found")).toBeTruthy();
  });

  it("shows a failed call's error, and a denied call as not run", () => {
    const { rerender } = render(
      <ToolCallCard title="Refund" status="failed" error="Card declined" />,
    );
    expect(screen.getByText("Failed")).toBeTruthy();
    expect(screen.getByText("Card declined")).toBeTruthy();
    rerender(<ToolCallCard title="Refund" status="denied" />);
    expect(screen.getByText("Not run")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Details" })).toBeNull();
  });

  it("keeps the tool's name and result in their own direction right to left", () => {
    render(
      <I18nProvider locale="ar">
        <ToolCallCard title="بحث الطلبات" status="done" output="وُجد ٣ طلبات" defaultExpanded />
      </I18nProvider>,
    );
    expect(screen.getByText("بحث الطلبات").getAttribute("dir")).toBe("auto");
    expect(screen.getByText("وُجد ٣ طلبات").getAttribute("dir")).toBe("auto");
  });
});
