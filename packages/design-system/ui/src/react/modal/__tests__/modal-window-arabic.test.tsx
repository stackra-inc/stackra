/**
 * Stackra file contract:
 * Purpose: proves the web Modal's window reads right to left in Arabic: under a `DesignSystemProvider` with the `ar`
 *          locale the document is `dir="rtl"`, and `Modal.Expand` is named from the Arabic catalogue, "توسيع" (Expand)
 *          and then "استعادة" (Restore), while the window fills the screen and comes back.
 * Boundary: jsdom with real HeroUI and a stubbed matchMedia; `useUiText` is replaced by a translator over the shipped
 *           Arabic catalogue, so the test proves the Arabic keys exist without mounting i18n's container.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); ADR 0403; ADR 0022; STA-3811.
 */
// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";

import { DesignSystemProvider } from "#react/design-system-provider/design-system-provider";
import { Modal } from "#react/modal/modal";

vi.mock("#react/hooks/use-ui-text", async () => {
  const { formatMessage } = await import("@stackra/i18n");
  const arabic = (await import("../../../../assets/lang/ar/ui.json")).default;
  return {
    useUiText:
      () =>
      (key: string, values?: Readonly<Record<string, unknown>>): string =>
        formatMessage({ ui: arabic } as never, key as never, values as never, "ar"),
  };
});

const press = (element: HTMLElement) => act(() => element.click());

describe("Modal window (web, Arabic)", () => {
  beforeEach(() => {
    // jsdom has no matchMedia; the provider asks it for the system scheme and motion.
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads right to left and names Expand and Restore in Arabic", () => {
    render(
      <DesignSystemProvider locale="ar">
        <Modal size="window" defaultOpen label="الإعدادات">
          <Modal.Header>
            <Modal.Expand />
          </Modal.Header>
          <Modal.Body>الأعضاء</Modal.Body>
        </Modal>
      </DesignSystemProvider>,
    );
    expect(document.documentElement.dir).toBe("rtl");
    const dialog = screen.getByRole("dialog", { name: "الإعدادات" });
    press(screen.getByRole("button", { name: "توسيع" }));
    expect(dialog.getAttribute("data-window")).toBe("expanded");
    press(screen.getByRole("button", { name: "استعادة" }));
    expect(dialog.getAttribute("data-window")).toBe("window");
  });
});
