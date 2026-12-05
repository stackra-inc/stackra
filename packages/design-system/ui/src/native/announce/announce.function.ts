/**
 * Stackra file contract:
 * Purpose: `announce(words)`, says a short line through the phone's screen reader (VoiceOver on iOS, TalkBack on
 *          Android) without moving focus, for a change the person did not cause, such as an answer that finished.
 * Boundary: a thin wrapper over `AccessibilityInfo.announceForAccessibility`, so a package that draws through
 *           `@stackra/ui/native` never imports React Native itself. Empty words are skipped. A live region alone reaches
 *           TalkBack only, which is why the native parts announce through this.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3327; WCAG 2.2 SC 4.1.3.
 */
import { AccessibilityInfo } from "react-native";

/**
 * Announces the words through the screen reader.
 *
 * @param words - the line to say, in the reader's language.
 * @example
 * announce("Sage answered.");
 */
export function announce(words: string): void {
  const line = words.trim();
  if (line !== "") AccessibilityInfo.announceForAccessibility(line);
}
