/**
 * Stackra file contract:
 * Purpose: proves `announce` hands non-empty words to the platform screen reader (VoiceOver and TalkBack through
 *          `AccessibilityInfo`), trimmed, and ignores empty words.
 * Boundary: React Native does not run in vitest: `AccessibilityInfo` is a recording stand-in.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); STA-3327; WCAG 2.2 SC 4.1.3.
 */
import { announce } from "#native/announce/announce.function";

/** What the stand-in heard. */
const heard = vi.hoisted(() => [] as string[]);

vi.mock("react-native", () => ({
  AccessibilityInfo: { announceForAccessibility: (words: string) => heard.push(words) },
}));

describe("announce", () => {
  it("announces trimmed words and skips empty ones", () => {
    announce("  Sage answered.  ");
    announce("   ");
    expect(heard).toEqual(["Sage answered."]);
  });
});
