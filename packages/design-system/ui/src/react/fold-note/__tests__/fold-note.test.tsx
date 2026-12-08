/**
 * Stackra file contract:
 * Purpose: proves the web FoldNote (STA-3811): an empty polite status until an aside folds to make room; then "Folded to
 *          make room" with Keep open for four seconds; held while the pointer rests on it and while focus is in it, then
 *          gone; shown again on the next fold; and Keep open asking the app to keep the aside open, the note going at
 *          once.
 * Boundary: jsdom with real HeroUI and React Aria, and fake timers; English words from the catalogue.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); WCAG 2.2 SC 2.2.1 and 4.1.3; STA-3811 (the adaptive asides).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { FOLD_NOTE_MS } from "#core/constants/fold-note-ms.constant";
import { FoldNote } from "#react/fold-note/fold-note";

/** The note's Keep open button, or null while the note is hidden. */
const keepOpen = () => screen.queryByRole("button", { name: "Keep open" });

afterEach(() => {
  vi.useRealTimers();
});

describe("FoldNote (web)", () => {
  it("is an empty polite status until an aside folds to make room", () => {
    render(<FoldNote isShown={false} onKeepOpen={vi.fn()} />);
    expect(screen.getByRole("status").textContent).toBe("");
    expect(keepOpen()).toBeNull();
  });

  it("shows for four seconds after a fold, then goes", () => {
    vi.useFakeTimers();
    const onKeepOpen = vi.fn();
    const { rerender } = render(<FoldNote isShown={false} onKeepOpen={onKeepOpen} />);
    rerender(<FoldNote isShown onKeepOpen={onKeepOpen} />);
    expect(screen.getByRole("status").textContent).toContain("Folded to make room");
    act(() => vi.advanceTimersByTime(FOLD_NOTE_MS - 1));
    expect(keepOpen()).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(keepOpen()).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("stays while the pointer or focus is on it, and shows again on the next fold", () => {
    vi.useFakeTimers();
    const onKeepOpen = vi.fn();
    const { rerender } = render(<FoldNote isShown onKeepOpen={onKeepOpen} />);
    const status = screen.getByRole("status");
    fireEvent.pointerEnter(status);
    act(() => vi.advanceTimersByTime(FOLD_NOTE_MS * 3));
    expect(keepOpen()).not.toBeNull();
    fireEvent.pointerLeave(status);
    fireEvent.focus(keepOpen() as HTMLElement);
    act(() => vi.advanceTimersByTime(FOLD_NOTE_MS * 3));
    expect(keepOpen()).not.toBeNull();
    fireEvent.blur(keepOpen() as HTMLElement);
    act(() => vi.advanceTimersByTime(FOLD_NOTE_MS));
    expect(keepOpen()).toBeNull();
    // The aside comes back, then folds again: the note shows once more.
    rerender(<FoldNote isShown={false} onKeepOpen={onKeepOpen} />);
    rerender(<FoldNote isShown onKeepOpen={onKeepOpen} />);
    expect(keepOpen()).not.toBeNull();
  });

  it("asks the app to keep the aside open from Keep open, and goes at once", () => {
    const onKeepOpen = vi.fn();
    render(<FoldNote isShown onKeepOpen={onKeepOpen} className="absolute" />);
    act(() => (keepOpen() as HTMLElement).click());
    expect(onKeepOpen).toHaveBeenCalledTimes(1);
    expect(keepOpen()).toBeNull();
    expect(screen.getByRole("status").className).toContain("absolute");
  });
});
