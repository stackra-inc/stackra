/**
 * Stackra file contract:
 * Purpose: `ResourceDrawerProps`, the props of `ResourceDrawer`, the layout every drawer addressed by the URL shares: the
 *          header's title, subtitle, chips and actions, the notice under it, the toolbar pinned under that, the body, and
 *          the footer's actions with one primary.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); ADR 0302 (decision 3); STA-3051 (the ResourceDrawer layout);
 *          STA-3811 (the notice slot).
 */
import type { ReactNode } from "react";

import type { ResourceDrawerAction } from "#react/route-drawer/resource-drawer-action.type";

/** Props of `ResourceDrawer`. */
export interface ResourceDrawerProps {
  /** The title, a level-2 heading that names the drawer. */
  readonly title: ReactNode;
  /** A short line under the title (a number, a date, who owns it). */
  readonly subtitle?: ReactNode;
  /** Chips under the title: a status, a type, a count. */
  readonly chips?: ReactNode;
  /**
   * Extra header controls, before the width menu and Close: a `RecordPager` first ("1 of 5"), then a menu of more
   * actions.
   */
  readonly headerActions?: ReactNode;
  /**
   * One notice under the header, for what the person should know before acting: a newer version with a Reload action,
   * an expiry, a read-only record. Put one `Alert` in it; the band is a polite live region, so the notice is read out
   * when it appears.
   */
  readonly notice?: ReactNode;
  /** A band pinned under the header, above the scrolling body: steps, tabs or a filter. */
  readonly toolbar?: ReactNode;
  /** The body, the one part that scrolls. */
  readonly children?: ReactNode;
  /** The one primary action, last in the footer; ⌘↵ presses it. */
  readonly primary?: ResourceDrawerAction | undefined;
  /** Secondary actions, before the primary. */
  readonly secondary?: readonly ResourceDrawerAction[] | undefined;
  /** Content at the footer's start, such as "Step 2 of 3". */
  readonly footerStart?: ReactNode;
  /** True to leave the Cancel button out of the footer. */
  readonly hideCancel?: boolean | undefined;
  /** The words of the Cancel button. Defaults to "Cancel" in the app's language. */
  readonly cancelLabel?: string | undefined;
  /**
   * The header's Back for a stepped drawer (the previous step). A stacked layer shows Back without it, and Back then
   * closes the layer (asking first when it holds edits).
   */
  readonly onBack?: (() => void) | undefined;
  /** The name of the Back button. Defaults to "Back" in the app's language. */
  readonly backLabel?: string | undefined;
  /** The name of the Close button. Defaults to "Close" in the app's language. */
  readonly closeLabel?: string | undefined;
}
