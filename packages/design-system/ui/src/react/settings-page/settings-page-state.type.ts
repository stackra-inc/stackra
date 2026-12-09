/**
 * Stackra file contract:
 * Purpose: `SettingsPageState`, what `useSettingsPageState` returns to the web SettingsPage: the current section, the
 *          guarded section change, the leave question, the menu's click and link-element hooks, and the guarded close.
 * Boundary: types only; internal to `settings-page/`, no entry exports it.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3855.
 */
import type { MouseEvent } from "react";

import type { SettingsPageSection } from "#contracts/types/settings-page-section.type";

/** What the hook returns to the page. */
export interface SettingsPageState {
  /** The id of the section to draw as current, or undefined for a page with no enabled section. */
  readonly currentId: string | undefined;
  /** Moves to a section through the guard: the menu's held-back clicks and the narrow-width picker call it. */
  readonly go: (id: string) => Promise<void>;
  /** Resolves true when the page may be left: at once while clean, else after the leave question (and a discard). */
  readonly mayLeave: () => Promise<boolean>;
  /** The menu's capture-phase click listener. */
  readonly onEntryClick: (section: SettingsPageSection, event: MouseEvent<HTMLElement>) => void;
  /** Keeps each menu link's element, so a held-back `route` link can be followed once the guard passes. */
  readonly onLinkRef: (id: string, element: HTMLAnchorElement | null) => void;
  /** Closes the page through the guard. */
  readonly close: () => Promise<void>;
}
