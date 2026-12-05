/**
 * Stackra file contract:
 * Purpose: `focusOn(view)`, moves the screen reader's focus (VoiceOver, TalkBack) to a view, for when the control that
 *          held it is gone, such as an approval card's pressed button.
 * Boundary: a thin wrapper over `AccessibilityInfo.setAccessibilityFocus` and `findNodeHandle`, so a part draws
 *           through `@stackra/ui/native` without importing React Native itself; a missing view does nothing.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3326; WCAG 2.2 SC 2.4.3.
 */
import { AccessibilityInfo, findNodeHandle } from "react-native";
import type { View } from "react-native";

/**
 * Moves the screen reader's focus to the view.
 *
 * @param view - the view to focus, or `null` before it mounts.
 * @example
 * focusOn(statusRef.current);
 */
export function focusOn(view: View | null): void {
  const handle = view === null ? null : findNodeHandle(view);
  if (handle !== null) AccessibilityInfo.setAccessibilityFocus(handle);
}
