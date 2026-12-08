/**
 * Stackra file contract:
 * Purpose: proves the native RequirementAttestForm refuses an invalid URL, a blank text and an unticked confirmation
 *          with the catalogue's words, submits the trimmed answer (a confirmation as "yes"), and shows and announces the
 *          catalogue's failure line when the submit rejects.
 * Boundary: React Native, HeroUI Native and the house parts do not run in vitest, so `react-native`, `heroui-native`
 *           and the parts are replaced by plain-DOM stand-ins (`#testing/fakes/requirement-parts-dom`); what reaches them
 *           is checked, not the look on a device. The English catalogue answers (no I18nProvider mounted).
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735; WCAG 2.2 SC 3.3.1.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { RequirementAttestForm } from "#native/requirement-attest-form/requirement-attest-form";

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

const URL_QUESTION = { en: "Your privacy policy's address", ar: "عنوان سياسة الخصوصية" };

describe("RequirementAttestForm (native)", () => {
  beforeEach(() => {
    spoken.lines = [];
  });

  it("refuses a URL that is not a full address, then submits the trimmed one", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    render(
      <RequirementAttestForm
        attestation={{ question: URL_QUESTION, answerKind: "url" }}
        onSubmit={onSubmit}
      />,
    );
    const field = screen.getByLabelText("Your privacy policy's address");
    fireEvent.change(field, { target: { value: "example.com" } });
    fireEvent.click(screen.getByText("Save answer"));
    expect(screen.getByText("Enter a full web address that starts with https://")).toBeTruthy();
    fireEvent.change(field, { target: { value: " https://example.com/privacy " } });
    await act(async () => {
      fireEvent.click(screen.getByText("Save answer"));
    });
    expect(onSubmit).toHaveBeenCalledWith("https://example.com/privacy");
  });

  it("refuses a blank text and an unticked confirmation, and submits yes once ticked", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    const { unmount } = render(
      <RequirementAttestForm
        attestation={{ question: { en: "Your number", ar: "رقمك" }, answerKind: "text" }}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByText("Save answer"));
    expect(screen.getByText("Enter an answer.")).toBeTruthy();
    unmount();
    render(
      <RequirementAttestForm
        attestation={{ question: { en: "Enrolled", ar: "مسجّلة" }, answerKind: "confirm" }}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByText("Save answer"));
    expect(screen.getByText("Turn this on to confirm.")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Enrolled" }));
    await act(async () => {
      fireEvent.click(screen.getByText("Save answer"));
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith("yes");
  });

  it("shows and announces the failure line when the submit rejects", async () => {
    render(
      <RequirementAttestForm
        attestation={{ question: { en: "Your number", ar: "رقمك" }, answerKind: "text" }}
        answer="123"
        onSubmit={() => Promise.reject(new Error("server text"))}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByText("Save answer"));
    });
    expect(screen.getByRole("alert").textContent).toBe(
      "Your answer could not be saved. Try again.",
    );
    expect(spoken.lines).toEqual(["Your answer could not be saved. Try again."]);
  });
});
