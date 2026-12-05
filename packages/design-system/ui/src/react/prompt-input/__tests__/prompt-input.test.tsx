/**
 * Stackra file contract:
 * Purpose: proves the web PromptInput sends the trimmed text on Enter and clears, keeps Shift+Enter for a new line,
 *          refuses to send empty text or while a reply runs, turns its button into Stop while streaming, and hands
 *          dropped files on.
 *          Its run state in `data-status` (STA-3317).
 *          Its buttons' words and variant (STA-3212), and the Stop button's visible word on request: a pill with the
 *          square and the catalogue's "Stop", still named "Stop generating" (or `stopLabel`), which holds its word.
 * Boundary: jsdom with the real HeroUI button.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { PromptInput } from "#react/prompt-input/prompt-input";

const box = () => screen.getByRole("textbox", { name: "Message input" }) as HTMLTextAreaElement;

describe("PromptInput (web)", () => {
  it("sends the trimmed text on Enter, then clears", () => {
    const onSubmit = vi.fn();
    render(<PromptInput onSubmit={onSubmit} />);
    fireEvent.change(box(), { target: { value: "  Summarise October  " } });
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith("Summarise October");
    expect(box().value).toBe("");
  });

  it("keeps Shift+Enter for a new line and never sends empty text", () => {
    const onSubmit = vi.fn();
    render(<PromptInput onSubmit={onSubmit} />);
    fireEvent.keyDown(box(), { key: "Enter" });
    fireEvent.change(box(), { target: { value: "Hi" } });
    fireEvent.keyDown(box(), { key: "Enter", shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send message" }).hasAttribute("disabled")).toBe(
      false,
    );
  });

  it("locks the text and offers Stop while streaming", () => {
    const onSubmit = vi.fn();
    const onStop = vi.fn();
    render(
      <PromptInput onSubmit={onSubmit} onStop={onStop} status="streaming" defaultValue="Hi" />,
    );
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(box().readOnly).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Stop generating" }));
    expect(onStop).toHaveBeenCalled();
  });

  it("hands dropped files on", () => {
    const onFilesDrop = vi.fn();
    const { container } = render(<PromptInput onSubmit={() => {}} onFilesDrop={onFilesDrop} />);
    const file = new File(["x"], "menu.pdf");
    const shell = box().parentElement as HTMLElement;
    fireEvent.dragOver(shell);
    expect(container.querySelector("[data-dragging]")).toBeTruthy();
    fireEvent.drop(shell, { dataTransfer: { files: [file] } });
    expect(onFilesDrop).toHaveBeenCalledWith([file]);
  });

  it("carries its run state in data-status", () => {
    const { container } = render(
      <PromptInput onSubmit={vi.fn()} status="streaming" onStop={vi.fn()} />,
    );
    expect(container.querySelector("[data-slot=prompt-input]")?.getAttribute("data-status")).toBe(
      "streaming",
    );
  });

  it("names its send and stop buttons with the caller's words (STA-3212)", () => {
    const { rerender } = render(
      <PromptInput onSubmit={vi.fn()} sendLabel="أرسل" sendVariant="core" />,
    );
    expect(screen.getByRole("button", { name: "أرسل" })).toBeTruthy();
    rerender(
      <PromptInput onSubmit={vi.fn()} onStop={vi.fn()} status="streaming" stopLabel="أوقف" />,
    );
    expect(screen.getByRole("button", { name: "أوقف" })).toBeTruthy();
  });

  it("shows a visible Stop word on request, named for the full action (STA-3212)", () => {
    const onStop = vi.fn();
    const { rerender } = render(
      <PromptInput onSubmit={vi.fn()} onStop={onStop} status="streaming" isStopWordVisible />,
    );
    const stop = screen.getByRole("button", { name: "Stop generating" });
    expect(stop.textContent).toBe("Stop");
    fireEvent.click(stop);
    expect(onStop).toHaveBeenCalled();
    // The word is only drawn while a reply streams; Send stays an icon.
    rerender(<PromptInput onSubmit={vi.fn()} isStopWordVisible />);
    expect(screen.getByRole("button", { name: "Send message" }).textContent).toBe("");
    // Without the option, Stop stays an icon.
    rerender(<PromptInput onSubmit={vi.fn()} onStop={onStop} status="streaming" />);
    expect(screen.getByRole("button", { name: "Stop generating" }).textContent).toBe("");
  });

  it("keeps the visible Stop word inside a caller's stopLabel (STA-3212, WCAG 2.5.3)", () => {
    const { rerender } = render(
      <PromptInput
        onSubmit={vi.fn()}
        onStop={vi.fn()}
        status="streaming"
        isStopWordVisible
        stopLabel="Stop the answer"
      />,
    );
    expect(screen.getByRole("button", { name: "Stop the answer" }).textContent).toBe("Stop");
    // A name without the word: the name is the visible text, so voice control finds the button by what it shows.
    rerender(
      <PromptInput
        onSubmit={vi.fn()}
        onStop={vi.fn()}
        status="streaming"
        isStopWordVisible
        stopLabel="Cancel reply"
      />,
    );
    expect(screen.getByRole("button", { name: "Cancel reply" }).textContent).toBe("Cancel reply");
  });
});
