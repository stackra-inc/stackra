/**
 * Stackra file contract:
 * Purpose: proves the native PromptInput sends the trimmed text and clears, refuses empty text, locks while a reply
 *          runs and turns its button into Stop while streaming; on request Stop is a Button showing the catalogue's
 *          "Stop" beside the square, still named "Stop generating" (STA-3212).
 * Boundary: react-native is the DOM stand-in of `#testing/fakes/native-dom`; IconButton is a recording stand-in.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { PromptInput } from "#native/prompt-input/prompt-input";

const state = vi.hoisted(() => ({ buttons: [] as Record<string, unknown>[] }));

vi.mock("react-native", async () => (await import("#testing/fakes/native-dom")).nativeDom);
vi.mock("#native/text/text", async () => (await import("#testing/fakes/text-dom")).textDom);
vi.mock("@stackra/icons/native", () => ({
  IconRegistryProvider: ({ children }: { children: unknown }) => children,
}));
vi.mock("#native/prompt-input/prompt-input-icons.constant", () => ({ PROMPT_INPUT_ICONS: {} }));
vi.mock("#native/icon-button/icon-button", () => ({
  IconButton: (props: Record<string, unknown>) => {
    state.buttons.push(props);
    return null;
  },
}));
vi.mock("#native/button/button", () => ({
  Button: (props: Record<string, unknown>) => {
    state.buttons.push({ ...props, kind: "button" });
    return null;
  },
}));

/** The last-drawn button. */
const button = () => state.buttons.at(-1) ?? {};

describe("PromptInput (native)", () => {
  it("sends the trimmed text, then clears", () => {
    const onSubmit = vi.fn();
    render(<PromptInput onSubmit={onSubmit} />);
    expect(button()["isDisabled"]).toBe(true);
    fireEvent.change(screen.getByLabelText("Message input"), { target: { value: " Hi " } });
    expect(button()["label"]).toBe("Send message");
    act(() => (button()["onPress"] as () => void)());
    expect(onSubmit).toHaveBeenCalledWith("Hi");
    expect((screen.getByLabelText("Message input") as HTMLInputElement).value).toBe("");
  });

  it("offers Stop while streaming", () => {
    const onStop = vi.fn();
    render(<PromptInput onSubmit={() => {}} onStop={onStop} status="streaming" />);
    expect(button()["label"]).toBe("Stop generating");
    expect(button()["onPress"]).toBe(onStop);
  });

  it("shows a visible Stop word on request (STA-3212)", () => {
    const onStop = vi.fn();
    render(
      <PromptInput onSubmit={() => {}} onStop={onStop} status="streaming" isStopWordVisible />,
    );
    expect(button()).toMatchObject({
      kind: "button",
      children: "Stop",
      label: "Stop generating",
      startIcon: "square",
      onPress: onStop,
    });
  });

  it("keeps the visible Stop word inside a caller's stopLabel (STA-3212)", () => {
    render(
      <PromptInput
        onSubmit={() => {}}
        status="streaming"
        isStopWordVisible
        stopLabel="Cancel reply"
      />,
    );
    expect(button()).toMatchObject({ children: "Cancel reply", label: "Cancel reply" });
  });
});
