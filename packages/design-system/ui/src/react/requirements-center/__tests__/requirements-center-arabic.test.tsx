/**
 * Stackra file contract:
 * Purpose: proves the web RequirementsCenter reads right to left in Arabic: under a `DesignSystemProvider` with the
 *          `ar` locale the document is `dir="rtl"`, the requirements' own texts are picked in Arabic and the catalogue's
 *          Arabic words (store switch, readiness, status) show.
 * Boundary: jsdom with real HeroUI and a stubbed matchMedia; `useUiText` is replaced by a translator over the shipped Arabic catalogue, so the
 *           test proves the Arabic keys exist and format with their ICU placeholders without mounting i18n's container.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); ADR 0403; ADR 0022; STA-3735.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { DesignSystemProvider } from "#react/design-system-provider/design-system-provider";
import { RequirementsCenter } from "#react/requirements-center/requirements-center";
import { fakeRequirementChecklists } from "#testing/fakes/fake-requirement-checklists";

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

describe("RequirementsCenter (web, Arabic)", () => {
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

  it("reads right to left with the Arabic texts", () => {
    render(
      <DesignSystemProvider locale="ar">
        <RequirementsCenter checklists={fakeRequirementChecklists()} />
      </DesignSystemProvider>,
    );
    expect(document.documentElement.dir).toBe("rtl");
    expect(screen.getByRole("radiogroup", { name: "المتاجر" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "متطلبات App Store" })).toBeTruthy();
    expect(screen.getByText("رقم D-U-N-S")).toBeTruthy();
    expect(screen.getByText("الخطوة التالية: أدخل رقمك")).toBeTruthy();
    expect(screen.getByText("3 متطلبات إلزامية متبقية")).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "الحالة: مكتمل" }).length).toBeGreaterThan(0);
  });
});
