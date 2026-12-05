/**
 * Stackra file contract:
 * Purpose: proves the web NoSourceMarker shows "No source" with the line read beside it for a screen reader, takes the
 *          host's words, and keeps its words in their own direction right to left.
 * Boundary: jsdom with real React Aria; the locale comes from React Aria's `I18nProvider`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21 and 44); STA-3053; ADR 0022 (test placement); WCAG 2.2 SC 1.3.1.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import { NoSourceMarker } from "#react/no-source-marker/no-source-marker";

describe("NoSourceMarker (web)", () => {
  it("shows No source and reads why", () => {
    const { container } = render(<NoSourceMarker />);
    const marker = container.querySelector("[data-slot=no-source-marker]");
    expect(marker?.textContent).toContain("No source");
    expect(marker?.textContent).toContain(
      "This line cites no source. Check it before you rely on it.",
    );
  });

  it("takes the host's words, in their own direction right to left", () => {
    render(
      <I18nProvider locale="ar">
        <NoSourceMarker label="بلا مصدر" description="تحقّق منه" />
      </I18nProvider>,
    );
    expect(screen.getByText("بلا مصدر").getAttribute("dir")).toBe("auto");
    expect(screen.getByText("تحقّق منه")).toBeTruthy();
  });
});
