/**
 * Stackra file contract:
 * Purpose: `SidebarStateProps`, the web props that set up a sidebar's state: the shared contract's state props plus the
 *          web-only ones (the layout, the fold state, the mobile breakpoint, the keyboard shortcut, expand-on-hover, the
 *          resizable width, the rows' density, the pin and the storage key). `SidebarProvider` takes them, and so does a
 *          `Sidebar` drawn without a provider.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12); owner request 2026-10-29 (STA-1371, robust sidebar); STA-3811 (the
 *          layouts, the fold states, the density and the pin).
 */
import type { CollectionDensity } from "#contracts/enums/collection-density.enum";
import type { LayoutBreakpoint } from "#contracts/enums/layout-breakpoint.enum";
import type { SidebarFoldState } from "#contracts/enums/sidebar-fold-state.enum";
import type { SidebarLayout } from "#contracts/enums/sidebar-layout.enum";
import type { SidebarContractProps } from "#contracts/types/sidebar-contract-props.type";

/** The state props of a web sidebar. */
export interface SidebarStateProps extends Pick<
  SidebarContractProps,
  | "variant"
  | "collapsible"
  | "isCollapsed"
  | "defaultCollapsed"
  | "onCollapsedChange"
  | "isMobileOpen"
  | "onMobileOpenChange"
> {
  /**
   * How a sidebar drawn from `items` is arranged: `grouped` (the default: the places under their headings, the open
   * place's pages under it), `two-level` (a 52 px strip of the places beside the open place's pages) or `workspace`
   * (grouped, with the `todayCard` at the top). It is not the look, which is `variant`.
   */
  readonly layout?: SidebarLayout | undefined;
  /**
   * The fold state, for a controlled sidebar; pair it with `onStateChange`. `folded` is the 52 px strip of the places
   * in every layout; `hidden` takes the sidebar out of the page, and it peeks over the page while the pointer rests on
   * its edge. Given, it stands in for `isCollapsed` and `collapsible`. The app keeps the person's preference.
   */
  readonly state?: SidebarFoldState | undefined;
  /** The starting fold state, for an uncontrolled sidebar that takes the fold states. */
  readonly defaultState?: SidebarFoldState | undefined;
  /**
   * Called with the new fold state each time the sidebar opens, folds or hides, from its toggle, its shortcut or the
   * app. The toggle folds an open sidebar to the state it last folded to (`folded` the first time).
   */
  readonly onStateChange?: ((state: SidebarFoldState) => void) | undefined;
  /** The starting state of the phone drawer, for an uncontrolled drawer. Defaults to false. */
  readonly defaultMobileOpen?: boolean | undefined;
  /**
   * Below this breakpoint the sidebar is a drawer opened by `Sidebar.Trigger`; false keeps it in the page at every
   * width. Defaults to `md` under a `SidebarProvider` and to false for a Sidebar drawn on its own.
   */
  readonly collapseBelow?: LayoutBreakpoint | false | undefined;
  /** The key that toggles the sidebar with Cmd (macOS) or Ctrl, or false for none. Defaults to `b`. */
  readonly keyboardShortcut?: string | false | undefined;
  /** True to show a collapsed rail in full while the pointer rests on it, over the page. Defaults to false. */
  readonly isExpandOnHover?: boolean | undefined;
  /** True to let the user drag (or arrow-key) the rail to set the width. Defaults to false. */
  readonly isResizable?: boolean | undefined;
  /** The expanded width in pixels, for a controlled width; pair it with `onWidthChange`. */
  readonly width?: number | undefined;
  /** The starting expanded width in pixels. Defaults to 256 (16 rem). */
  readonly defaultWidth?: number | undefined;
  /** The narrowest width a drag reaches, in pixels. Defaults to 208. */
  readonly minWidth?: number | undefined;
  /** The widest width a drag reaches, in pixels. Defaults to 400. */
  readonly maxWidth?: number | undefined;
  /** Called with the new width in pixels after each resize. */
  readonly onWidthChange?: ((width: number) => void) | undefined;
  /**
   * A key under which the collapsed or fold state, the pin and the width are kept in the browser's local storage, so
   * they survive a reload. Left out, nothing is stored.
   */
  readonly storageKey?: string | undefined;
  /**
   * How tall the rows are: `compact` draws 30 px rows for a dense side panel, `normal` (the default) 36 px with nested
   * rows of 32, and `roomy` 40 px with nested rows of 36.
   */
  readonly density?: CollectionDensity | undefined;
  /**
   * Whether the person pinned the sidebar open, for a controlled pin; pair it with `onPinnedChange`. The sidebar never
   * folds itself: the pin is what the app's layout reads before it folds the sidebar to make room (`adaptiveAsidesOf`),
   * so a pinned sidebar folds only when the person folds it.
   */
  readonly isPinned?: boolean | undefined;
  /** The starting pin, for an uncontrolled pin. Defaults to false. */
  readonly defaultPinned?: boolean | undefined;
  /** Called with the new pin each time it changes through `useSidebar().setPinned`. */
  readonly onPinnedChange?: ((isPinned: boolean) => void) | undefined;
}
