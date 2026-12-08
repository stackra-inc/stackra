/**
 * Stackra file contract:
 * Purpose: proves the native RequirementsCenter switches between the stores' checklists, opens a requirement's sheet
 *          from its row and wires the host's callbacks to it, and draws its loading, empty and error states.
 * Boundary: React Native, HeroUI Native and the house parts do not run in vitest, so `react-native`, `heroui-native`
 *           and the parts are replaced by plain-DOM stand-ins (`#testing/fakes/requirement-parts-dom`); what reaches them
 *           is checked, not the look on a device. The English catalogue answers (no I18nProvider mounted).
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { RequirementsCenter } from "#native/requirements-center/requirements-center";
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

const CHECKLISTS = fakeRequirementChecklists();

describe("RequirementsCenter (native)", () => {
  it("switches stores and opens a requirement's sheet", async () => {
    const onStoreChange = vi.fn();
    const onComplete = vi.fn(() => Promise.resolve());
    render(
      <RequirementsCenter
        checklists={CHECKLISTS}
        onStoreChange={onStoreChange}
        onComplete={onComplete}
      />,
    );
    expect(screen.getByRole("radiogroup", { name: "Stores" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "App Store" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Google Play" }));
    expect(onStoreChange).toHaveBeenCalledWith("google_play");
    expect(screen.getByRole("heading", { level: 2, name: "Google Play" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Play organisation verification" }));
    expect(screen.getByRole("dialog", { name: "Play organisation verification" })).toBeTruthy();
    // Done already: nothing to mark done.
    expect(screen.queryByText("Mark as done")).toBeNull();
    await act(async () => undefined);
  });

  it("draws the loading, empty and error states", () => {
    const onRetry = vi.fn();
    const { rerender } = render(<RequirementsCenter checklists={[]} isLoading />);
    expect(screen.getByLabelText("Loading requirements")).toBeTruthy();
    rerender(<RequirementsCenter checklists={[]} />);
    expect(screen.getByRole("heading", { name: "No requirements for this store" })).toBeTruthy();
    rerender(<RequirementsCenter checklists={CHECKLISTS} isError onRetry={onRetry} />);
    expect(screen.getByRole("heading", { name: "The requirements could not load" })).toBeTruthy();
    fireEvent.click(screen.getByText("Try again"));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
