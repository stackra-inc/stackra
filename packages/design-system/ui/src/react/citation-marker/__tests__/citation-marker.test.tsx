/**
 * Stackra file contract:
 * Purpose: proves the web CitationMarker shows the source's number, is a link named "Source <n>: <title>" that opens
 *          the source in a new tab, is a button that calls the host without a link, is plain text without either, and
 *          sits inline right to left.
 *          An unsafe href draws plain text (review L11).
 * Boundary: jsdom with real React Aria; the locale comes from React Aria's `I18nProvider`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 44); STA-3053; ADR 0022 (test placement); WCAG 2.2 SC 2.4.4, 4.1.2.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import { CitationMarker } from "#react/citation-marker/citation-marker";

describe("CitationMarker (web)", () => {
  it("is a link to the source, named by its number and title", () => {
    render(<CitationMarker index={2} title="Orders board" href="https://example.com/orders" />);
    const link = screen.getByRole("link", { name: "Source 2: Orders board" });
    expect(link.textContent).toBe("2");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.closest("[data-slot=citation-marker]")).toBeTruthy();
  });

  it("is a button that calls the host when there is no link", () => {
    const onPress = vi.fn();
    render(<CitationMarker index={1} onPress={onPress} />);
    fireEvent.click(screen.getByRole("button", { name: "Source 1" }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("is plain text with neither, still named for a screen reader", () => {
    render(<CitationMarker index={3} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByLabelText("Source 3").textContent).toBe("3");
  });

  it("sits inline right to left", () => {
    render(
      <I18nProvider locale="ar">
        <p>
          نص <CitationMarker index={1} title="لوحة الطلبات" href="https://example.com" />
        </p>
      </I18nProvider>,
    );
    expect(screen.getByRole("link").closest("sup")).toBeTruthy();
  });

  it("draws an unsafe href as plain text, never a link", () => {
    for (const href of ["javascript:alert(1)", "//evil.example", "/\\evil.example"]) {
      const { unmount } = render(<CitationMarker index={1} href={href} />);
      expect(screen.queryByRole("link")).toBeNull();
      unmount();
    }
  });
});
