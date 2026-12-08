/**
 * Stackra file contract:
 * Purpose: proves the native ContactSupportButton opens its sheet, refuses a blank message, sends the trimmed message,
 *          closes, announces the sent line and names the conversation, and keeps the sheet open with the failure line
 *          when the send rejects.
 * Boundary: React Native, HeroUI Native and the house parts do not run in vitest, so `react-native`, `heroui-native`
 *           and the parts are replaced by plain-DOM stand-ins (`#testing/fakes/requirement-parts-dom`); what reaches them
 *           is checked, not the look on a device. The English catalogue answers (no I18nProvider mounted).
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { ContactSupportButton } from "#native/contact-support-button/contact-support-button";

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

/** Opens the sheet and types a message. */
function openAndType(message: string): void {
  fireEvent.click(screen.getByText("Contact support"));
  fireEvent.change(screen.getByLabelText("Your message"), { target: { value: message } });
}

describe("ContactSupportButton (native)", () => {
  beforeEach(() => {
    spoken.lines = [];
  });

  it("refuses a blank message", () => {
    const onSend = vi.fn(() => Promise.resolve("conv_1"));
    render(<ContactSupportButton onSend={onSend} />);
    openAndType("  ");
    fireEvent.click(screen.getByText("Send"));
    expect(screen.getByText("Write a message first.")).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("sends, closes, announces and names the conversation", async () => {
    const onSend = vi.fn(() => Promise.resolve("conv_7"));
    render(<ContactSupportButton onSend={onSend} />);
    openAndType(" Stuck on enrolment ");
    await act(async () => {
      fireEvent.click(screen.getByText("Send"));
    });
    expect(onSend).toHaveBeenCalledWith("Stuck on enrolment");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(/Conversation conv_7 is open/)).toBeTruthy();
    expect(spoken.lines).toEqual(["Message sent. We reply in this conversation."]);
  });

  it("keeps the sheet open with the failure line when the send rejects", async () => {
    render(<ContactSupportButton onSend={() => Promise.reject(new Error("server text"))} />);
    openAndType("Help");
    await act(async () => {
      fireEvent.click(screen.getByText("Send"));
    });
    expect(screen.getByRole("dialog", { name: "Contact support" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(
      "Your message could not be sent. Try again.",
    );
  });
});
