/**
 * Stackra file contract:
 * Purpose: the web `StatusBar`: the 26 px bar along the bottom of a desktop app's frame. A `footer`, the frame's
 *          content-information landmark, named by `label` ("Status" by default), holding a HeroUI Toolbar with the
 *          `startContent` group at the logical start and the `endContent` group at the logical end. The items are
 *          `StatusBar.Item` (plain words) and `StatusBar.Button` (opens what it reports), 22 px high, on the surface
 *          role with a hairline above and 12 px muted words. Tab reaches the bar's buttons once and the arrow keys move
 *          between them, mirrored in right-to-left. The bar never wraps: on a narrow window the words truncate.
 * Boundary: web only. A phone has no status bar, so a phone app shows the same facts where a phone shows them: a
 *           count as a `TabBar` badge or in the `NavigationHeader`, a sync or connection state in a `SystemBanner` or
 *           a toast, and each full list on its own screen or `Sheet`. The bar imports no other shell piece (ADR 0317
 *           decision 4); the app places it as the last row of its frame, outside `main`, where a `footer` is the
 *           page's content-information landmark, and owns every item. The 22 px environment bar is
 *           `EnvironmentBanner`, not this.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0317 (decisions 1, 4 and 5); ADR 0165 (HeroUI v3 on web); STA-3811
 *          (G4, the status bar); WCAG 2.2 SC 1.3.1, 1.4.10 and 2.1.1.
 */
/* oxlint-disable react/only-export-components -- the compound is Object.assign(Root, parts), so the export is the
   root function, which React Refresh takes as a component; the boundary holds (rule-gap B-6). */
import { cn, Toolbar } from "@heroui/react";
import type { ReactElement } from "react";

import { STATUS_BAR_KEYS } from "#core/constants/status-bar-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import { StatusBarButton } from "#react/status-bar/status-bar-button";
import { StatusBarItem } from "#react/status-bar/status-bar-item";
import type { StatusBarProps } from "#react/status-bar/status-bar.props";

/** The bar: a named landmark holding one toolbar, with the start group first and the end group at the far end. */
function StatusBarRoot({
  startContent,
  endContent,
  label,
  className,
  ...rest
}: StatusBarProps): ReactElement {
  const t = useUiText();
  const name = label ?? t(STATUS_BAR_KEYS.ui.status_bar.label);
  return (
    <footer
      {...rest}
      aria-label={name}
      data-slot="status-bar"
      className={cn(
        // 6.5 spacing steps: 26 px on the default 4 px scale.
        "flex h-6.5 shrink-0 items-center border-t border-separator bg-surface text-xs text-muted",
        className,
      )}
    >
      <Toolbar
        aria-label={name}
        className="flex h-full min-w-0 flex-1 items-center gap-1 overflow-hidden px-1 whitespace-nowrap"
      >
        <div data-slot="status-bar-start" className="flex min-w-0 items-center gap-1">
          {startContent}
        </div>
        <div data-slot="status-bar-end" className="ms-auto flex min-w-0 items-center gap-1">
          {endContent}
        </div>
      </Toolbar>
    </footer>
  );
}

/** The parts of the compound. */
interface StatusBarParts {
  /** Plain words, with an optional icon or dot and a tone; `isLive` reads each change out politely. */
  readonly Item: typeof StatusBarItem;
  /** An item that opens what it reports: `onPress` runs it, `href` makes it a link. */
  readonly Button: typeof StatusBarButton;
}

/**
 * The status bar of a desktop app's frame: put `StatusBar.Item`s and `StatusBar.Button`s in `startContent` and
 * `endContent`. Give an item a `tone` for the state it reports (drawn in the theme's colour and said in words) and
 * `isLive` when its words change while the viewer works.
 */
export const StatusBar: typeof StatusBarRoot & StatusBarParts = Object.assign(StatusBarRoot, {
  Item: StatusBarItem,
  Button: StatusBarButton,
});
