/**
 * Stackra file contract:
 * Purpose: proves the native RequirementsChecklist names its card by the store, counts the required items left or says
 *          the store is ready, draws each row's status, "Required" chip and notes, reports a row press by id, and draws
 *          its loading and empty states.
 * Boundary: React Native, HeroUI Native and the house parts do not run in vitest, so `react-native`, `heroui-native`
 *           and the parts are replaced by plain-DOM stand-ins (`#testing/fakes/requirement-parts-dom`); what reaches them
 *           is checked, not the look on a device. The English catalogue answers (no I18nProvider mounted).
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";

import type { RequirementsStoreChecklist } from "#contracts/types/requirements-store-checklist.type";
import { RequirementsChecklist } from "#native/requirements-checklist/requirements-checklist";
import { fakeRequirementChecklists } from "#testing/fakes/fake-requirement-checklists";

/** What the stand-ins announced. */
const spoken = vi.hoisted(() => ({ lines: [] as string[] }));

vi.mock("react-native", async () => {
  const { nativeDom } = await import("#testing/fakes/native-dom");
  return {
    ...nativeDom,
    AccessibilityInfo: { announceForAccessibility: (text: string) => spoken.lines.push(text) },
  };
});
vi.mock(
  "heroui-native",
  async () => (await import("#testing/fakes/hero-native-dom")).heroNativeDom,
);
vi.mock("#native/text/text", async () => (await import("#testing/fakes/text-dom")).textDom);
vi.mock("#native/layout/stack", async () => {
  const { domOf } = await import("#testing/fakes/dom-of.function");
  return { Stack: domOf("div") };
});
vi.mock("#native/button/button", async () => ({
  Button: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Button,
}));
vi.mock("#native/chip/chip", async () => ({
  Chip: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Chip,
}));
vi.mock("#native/card/card", async () => ({
  Card: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Card,
}));
vi.mock("#native/status-badge/status-badge", async () => ({
  StatusBadge: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom
    .StatusBadge,
}));
vi.mock("#native/skeleton/skeleton", async () => ({
  Skeleton: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Skeleton,
}));
vi.mock("#native/visually-hidden/visually-hidden", async () => ({
  VisuallyHidden: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom
    .VisuallyHidden,
}));
vi.mock("#native/empty-state/empty-state", async () => ({
  EmptyState: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.EmptyState,
}));
vi.mock("#native/error-state/error-state", async () => ({
  ErrorState: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.ErrorState,
}));
vi.mock("#native/list/list-item", async () => ({
  ListItem: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.ListItem,
}));
vi.mock("#native/sheet/sheet", async () => ({
  Sheet: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Sheet,
}));
vi.mock("#native/switch/switch", async () => ({
  Switch: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Switch,
}));
vi.mock("#native/text-field/text-field", async () => ({
  TextField: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.TextField,
}));
vi.mock("#native/text-area/text-area", async () => ({
  TextArea: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.TextArea,
}));
vi.mock("#native/link/link", async () => ({
  Link: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Link,
}));
vi.mock("#native/heading/heading", async () => ({
  Heading: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Heading,
}));
vi.mock("#native/alert/alert", async () => ({
  Alert: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom.Alert,
}));
vi.mock("#native/segmented-control/segmented-control", async () => ({
  SegmentedControl: (await import("#testing/fakes/requirement-parts-dom")).requirementPartsDom
    .SegmentedControl,
}));

/** The fictional checklists, the App Store's first. */
const [APP_STORE, GOOGLE_PLAY] = fakeRequirementChecklists() as readonly [
  RequirementsStoreChecklist,
  RequirementsStoreChecklist,
];

describe("RequirementsChecklist (native)", () => {
  it("names the store, counts what is left and draws each row", () => {
    render(<RequirementsChecklist checklist={APP_STORE} />);
    expect(screen.getByLabelText("App Store requirements")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "App Store" })).toBeTruthy();
    expect(screen.getByText("3 required items left")).toBeTruthy();
    const enrolment = within(screen.getByTestId("requirement-apple_enrolment"));
    expect(enrolment.getByLabelText("Status: Not started")).toBeTruthy();
    expect(enrolment.getByText("Required")).toBeTruthy();
    expect(enrolment.getByText(/Next: Enrol your organisation/).textContent).toBe(
      "Next: Enrol your organisation\nNeeds first: D-U-N-S number\nUsually takes 2 days",
    );
    expect(
      within(screen.getByTestId("requirement-privacy_url")).queryByText("Required"),
    ).toBeNull();
  });

  it("says a store is ready and reports a row press", () => {
    const onSelect = vi.fn();
    render(<RequirementsChecklist checklist={GOOGLE_PLAY} onSelect={onSelect} />);
    expect(screen.getByText("Ready to publish")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Play organisation verification" }));
    expect(onSelect).toHaveBeenCalledWith("play_verification");
  });

  it("shows placeholder rows while it loads", () => {
    render(<RequirementsChecklist isLoading />);
    const card = screen.getByLabelText("Loading requirements");
    expect(card.getAttribute("aria-busy")).toBe("true");
    expect(document.querySelectorAll("[data-skeleton]").length).toBeGreaterThan(0);
  });

  it("shows the empty state for a store with no requirements", () => {
    render(<RequirementsChecklist checklist={{ ...GOOGLE_PLAY, items: [] }} />);
    expect(
      screen.getByRole("heading", { level: 3, name: "No requirements for this store" }),
    ).toBeTruthy();
  });
});
