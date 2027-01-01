/**
 * Stackra file contract:
 * Purpose: `SettingsPageNavProps`, the props of the web SettingsPage's side menu in `settings-page-nav.tsx`.
 * Boundary: types only; internal to `settings-page/`, no entry exports it.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3855.
 */
import type { MouseEvent } from "react";

import type { SettingsPageRouting } from "#contracts/enums/settings-page-routing.enum";
import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import type { SettingsPageSection } from "#contracts/types/settings-page-section.type";

/** Props of {@link SettingsPageNav}. */
export interface SettingsPageNavProps {
  /** The groups to draw. */
  readonly groups: readonly SettingsPageGroup[];
  /** The id of the current section, drawn selected; undefined when none is. */
  readonly currentId: string | undefined;
  /** How each entry links. */
  readonly routing: SettingsPageRouting;
  /** The landmark's spoken name. */
  readonly label: string;
  /** Classes of the `nav`, from the page's breakpoint table (it hides the menu below the breakpoint). */
  readonly className?: string | undefined;
  /** Sees every click on an entry first (capture phase); it may `preventDefault()` to hold the navigation back. */
  readonly onEntryClick: (section: SettingsPageSection, event: MouseEvent<HTMLElement>) => void;
  /** Receives each entry's element by section id (null when it unmounts), so the page can follow it later. */
  readonly onLinkRef: (id: string, element: HTMLAnchorElement | null) => void;
}
