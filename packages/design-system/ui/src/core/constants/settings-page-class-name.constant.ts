/**
 * Stackra file contract:
 * Purpose: `SETTINGS_PAGE_CLASS_NAME`, the classes of the web SettingsPage for each collapse breakpoint: `frame` is the
 *          two-column grid (a 16 rem side column, then the content) from the breakpoint up and one column below it;
 *          `side` makes the side column stick to the top of the scroll area beside the content; `nav` shows the side
 *          menu only from the breakpoint up; `picker` shows the section picker (a select) only below it.
 * Boundary: data only. The class names are written out in full so Tailwind finds them when it scans this package
 *           (`@source`); never build them from a template. The grid places the columns in document order, so the side
 *           column sits at the logical start and mirrors in right-to-left with no `rtl:` class. `minmax(0,1fr)` lets
 *           a wide table in the content scroll instead of pushing the page sideways.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (decision 6, widths are named); ADR 0060 (right-to-left); WCAG 2.2 SC 1.4.10; STA-3855.
 */
import type { LayoutBreakpoint } from "#contracts/enums/layout-breakpoint.enum";

/** The classes of one collapse breakpoint. */
interface SettingsPageClassName {
  /** The root grid. */
  readonly frame: string;
  /** The side column (switcher, search and menu). */
  readonly side: string;
  /** The side menu, hidden below the breakpoint. */
  readonly nav: string;
  /** The section picker, shown only below the breakpoint. */
  readonly picker: string;
}

/** The classes of each breakpoint. */
export const SETTINGS_PAGE_CLASS_NAME = Object.freeze({
  sm: {
    frame: "grid grid-cols-1 items-start gap-6 sm:grid-cols-[16rem_minmax(0,1fr)]",
    side: "flex min-w-0 flex-col gap-3 sm:sticky sm:top-0",
    nav: "hidden sm:block",
    picker: "sm:hidden",
  },
  md: {
    frame: "grid grid-cols-1 items-start gap-6 md:grid-cols-[16rem_minmax(0,1fr)]",
    side: "flex min-w-0 flex-col gap-3 md:sticky md:top-0",
    nav: "hidden md:block",
    picker: "md:hidden",
  },
  lg: {
    frame: "grid grid-cols-1 items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]",
    side: "flex min-w-0 flex-col gap-3 lg:sticky lg:top-0",
    nav: "hidden lg:block",
    picker: "lg:hidden",
  },
  xl: {
    frame: "grid grid-cols-1 items-start gap-6 xl:grid-cols-[16rem_minmax(0,1fr)]",
    side: "flex min-w-0 flex-col gap-3 xl:sticky xl:top-0",
    nav: "hidden xl:block",
    picker: "xl:hidden",
  },
} as const satisfies Record<LayoutBreakpoint, SettingsPageClassName>);
