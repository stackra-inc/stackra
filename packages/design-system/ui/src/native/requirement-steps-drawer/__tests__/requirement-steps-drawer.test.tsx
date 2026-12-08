/**
 * Stackra file contract:
 * Purpose: proves the native RequirementStepsDrawer opens a sheet named by the requirement's title with its steps,
 *          links, documents, wait and last check, offers only the actions its state allows (the main one `core`),
 *          calls each with the requirement's id, shows and announces the failure line when one rejects, and closes.
 * Boundary: React Native, HeroUI Native and the house parts do not run in vitest, so `react-native`, `heroui-native`
 *           and the parts are replaced by plain-DOM stand-ins (`#testing/fakes/requirement-parts-dom`); what reaches them
 *           is checked, not the look on a device. The English catalogue answers (no I18nProvider mounted).
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0520; ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import type { RequirementItem } from "#contracts/types/requirement-item.type";
import { RequirementStepsDrawer } from "#native/requirement-steps-drawer/requirement-steps-drawer";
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

const ITEMS = fakeRequirementChecklists()[0]?.items ?? [];
const byId = (id: string): RequirementItem =>
  ITEMS.find((each) => each.id === id) as RequirementItem;

describe("RequirementStepsDrawer (native)", () => {
  beforeEach(() => {
    spoken.lines = [];
  });

  it("draws the guide of an attested requirement and marks it waiting", async () => {
    const onMarkWaiting = vi.fn(() => Promise.resolve());
    render(
      <RequirementStepsDrawer
        item={byId("duns_number")}
        items={ITEMS}
        onClose={() => undefined}
        onAttest={() => Promise.resolve()}
        onMarkWaiting={onMarkWaiting}
        onContactSupport={() => Promise.resolve()}
      />,
    );
    expect(screen.getByRole("dialog", { name: "D-U-N-S number" })).toBeTruthy();
    expect(screen.getByText("Step 1")).toBeTruthy();
    expect(screen.getByText("Open the lookup").getAttribute("href")).toBe(
      "https://example.com/lookup",
    );
    expect(screen.getByText("Certificate of incorporation")).toBeTruthy();
    expect(screen.getByText("Usually takes 5 to 30 days")).toBeTruthy();
    expect(screen.getByLabelText("Your D-U-N-S number")).toBeTruthy();
    expect(screen.getByText("Save answer").getAttribute("data-variant")).toBe("core");
    expect(screen.getByText("I am waiting on the store").getAttribute("data-variant")).toBe(
      "secondary",
    );
    expect(screen.queryByText("Start")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByText("I am waiting on the store"));
    });
    expect(onMarkWaiting).toHaveBeenCalledWith("duns_number");
  });

  it("shows a failed check, runs it as the main action and announces its failure", async () => {
    const onRunCheck = vi.fn(() => Promise.reject(new Error("server text")));
    render(
      <RequirementStepsDrawer
        item={byId("support_url")}
        onClose={() => undefined}
        onRunCheck={onRunCheck}
      />,
    );
    expect(screen.getByText("Did not pass")).toBeTruthy();
    const check = screen.getByText("Run check");
    expect(check.getAttribute("data-variant")).toBe("core");
    await act(async () => {
      fireEvent.click(check);
    });
    expect(onRunCheck).toHaveBeenCalledWith("support_url");
    expect(screen.getByRole("alert").textContent).toBe("The check could not run. Try again.");
    expect(spoken.lines).toEqual(["The check could not run. Try again."]);
  });

  it("refuses Start while blocked and closes from its close button", () => {
    const onClose = vi.fn();
    render(
      <RequirementStepsDrawer
        item={byId("apple_enrolment")}
        items={ITEMS}
        onClose={onClose}
        onStart={() => Promise.resolve()}
      />,
    );
    expect(screen.queryByText("Start")).toBeNull();
    expect(screen.getByText("Needs first: D-U-N-S number")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("is closed without a requirement", () => {
    render(<RequirementStepsDrawer item={null} onClose={() => undefined} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
