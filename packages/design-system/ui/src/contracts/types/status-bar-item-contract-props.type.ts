/**
 * Stackra file contract:
 * Purpose: the props a `StatusBar` item takes, plain text or a button: its words, an optional icon, an optional dot, a
 *          tone from the feedback family and the choice to announce its changes politely.
 * Boundary: types only. The tone is said in words as well as drawn (the feedback family's word before the item's own,
 *           "Warning: Offline"), so it never rests on colour; the theme's roles draw it.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3748 (the feedback family); STA-3811 (G4); WCAG 2.2 SC 1.4.1 and
 *          4.1.3.
 */
import type { ReactNode } from "react";

import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import type { IconSlot } from "#contracts/types/icon-slot.type";

/** Props shared by `StatusBar.Item` and `StatusBar.Button`. */
export interface StatusBarItemContractProps {
  /** The item's words as the viewer reads them ("Up to date", "2 of 3 running"); they truncate, never wrap. */
  readonly children: ReactNode;
  /** An icon before the words, drawn at 14 px in the tone's colour: a name or an element. */
  readonly icon?: IconSlot | undefined;
  /**
   * The state the item reports: `default` (the default), `accent`, `success`, `warning`, `danger`, or the feedback
   * family's `ai` and `loading`. It colours the icon or dot from the theme (`warning` and `danger` the words too,
   * `danger` a little heavier) and puts the tone's word before the item's own for assistive technology ("Error: Sync
   * failing"); `default` and `accent` read as plain information and add no word. With no icon and no dot, the tone's
   * own icon is drawn, so its shape repeats the state.
   */
  readonly tone?: FeedbackTone | undefined;
  /** True draws a dot in the tone's colour before the words, as a "Live" item does; the words say what it means. */
  readonly hasDot?: boolean | undefined;
  /**
   * True makes the item a polite live region, for a value that changes while the viewer works (a run's progress, a
   * sync state): each change of its words is read out once, without moving focus. Left out, changes are silent.
   */
  readonly isLive?: boolean | undefined;
}
