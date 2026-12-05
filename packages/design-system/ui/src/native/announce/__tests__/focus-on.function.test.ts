/**
 * Stackra file contract:
 * Purpose: proves `focusOn` hands a mounted view's node to the screen reader's focus and does nothing before the view
 *          mounts.
 * Boundary: React Native does not run in vitest: `AccessibilityInfo` and `findNodeHandle` are recording stand-ins.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); STA-3326; WCAG 2.2 SC 2.4.3.
 */
import { focusOn } from "#native/announce/focus-on.function";

/** What the stand-in was asked to focus. */
const focused = vi.hoisted(() => [] as number[]);

vi.mock("react-native", () => ({
  AccessibilityInfo: { setAccessibilityFocus: (handle: number) => focused.push(handle) },
  findNodeHandle: () => 7,
}));

describe("focusOn", () => {
  it("focuses a mounted view and skips a missing one", () => {
    focusOn({} as never);
    focusOn(null);
    expect(focused).toEqual([7]);
  });
});
