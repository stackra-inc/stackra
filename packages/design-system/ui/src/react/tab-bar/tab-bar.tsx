/**
 * Stackra file contract:
 * Purpose: the web `TabBar`, the mobile-web twin of the native one: up to five tabs across the bottom of a small
 *          screen, each an icon over its label with an optional count badge. `floating` (the default) is a pill clear
 *          of the screen edges, as the iPhone's tab bar is, with the current tab on an `accent-soft` lozenge; `docked`
 *          is the full-width bar with a top rule. Pinned to the viewport bottom below the `md` breakpoint (and hidden
 *          above it, where the Sidebar takes over), clearing the home indicator with the bottom safe-area inset.
 * Boundary: a `nav` landmark named by `label`; each tab is a React Aria `Link` (an `href` reaches the app's router
 *           through the nearest `RouterProvider`) or a button for `onPress` only, the current one `aria-current="page"`,
 *           its name holding the badge ("Orders, 3"). Each tab is at least 56 px high. The row follows the reading
 *           direction. A fixed bar is followed by an empty `aria-hidden` block of its own height, hidden from `md` up,
 *           so a page that scrolls the document ends above the bar; a page that scrolls inside its own container pads
 *           itself. The block does not take `className`: a caller that hides or moves a fixed bar with a class keeps
 *           the reserved space, so it passes `position="static"` and places the bar itself instead. The bar asks for the `tab-bar` material role and nothing else: no blur is authored here, and no
 *           tab carries the role class or `data-pressed` (the role scales a pressed surface).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0317 (decision 7, as amended on 2026-12-03); ADR 0320 (decisions 4, 8
 *          and 11); ADR 0501 (section 9); ADR 0060; WCAG 2.2 SC 1.3.1, 2.4.8, 2.5.8 and 4.1.2; STA-1371; STA-3125.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";
import { Link } from "react-aria-components";

import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { currentStateOf } from "#core/functions/current-state-of.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { SlotIcon } from "#react/slot-icon/slot-icon";
import type { TabBarProps } from "#react/tab-bar/tab-bar.props";

/** The pill's bottom edge: 20 px, or the bottom safe-area inset less 14 px when that is larger. */
const FLOAT_BOTTOM =
  "bottom-[max(calc(var(--spacing)*5),calc(var(--safe-area-bottom)-var(--spacing)*3.5))]";

/** The hidden block under a fixed pill: the 62 px pill, its bottom edge and an 8 px gap. */
const FLOAT_CLEARANCE =
  "h-[calc(var(--spacing)*17.5+max(var(--spacing)*5,var(--safe-area-bottom)-var(--spacing)*3.5))]";

/** The hidden block under a fixed docked bar: its 56 px and the bottom safe-area inset. */
const DOCKED_CLEARANCE = "h-[calc(var(--spacing)*14+var(--safe-area-bottom))]";

/** The root's classes by look, in the flow (`static`) and pinned to the viewport (`fixed`). */
const ROOT = {
  floating: {
    // `min-w-0`: in a grid or flex parent the pill's minimum is its five 88 px tabs, which sizes the parent's track
    // to 448 px and lets `max-w-full` resolve against that; at zero the track is the room there is and the tabs
    // shrink to fit, so the pill never runs off a 320 px phone (STA-3866).
    static: "rounded-[var(--radius-pill)] mx-auto w-fit min-w-0 max-w-full",
    fixed: `rounded-[var(--radius-pill)] fixed inset-x-5 mx-auto w-fit z-(--z-float) md:hidden ${FLOAT_BOTTOM}`,
  },
  docked: {
    // The bottom safe-area token, as the pill's offset uses: `env(safe-area-inset-bottom, 0px)` in the theme.
    static: "border-t border-separator pb-[var(--safe-area-bottom)]",
    fixed:
      "border-t border-separator pb-[var(--safe-area-bottom)] fixed inset-x-0 bottom-0 z-(--z-float) md:hidden",
  },
} as const;

/** The row: the floating pill pads 4 px each side; its tabs are 88 px wide and shrink evenly at the margins. */
const ROW = {
  floating: "m-0 flex list-none px-1 py-0",
  docked: "m-0 flex list-none p-0",
} as const;

/** A tab's cell: 88 px wide in the pill, an equal share of the docked bar. */
const CELL = {
  floating: "w-22 min-w-0 shrink",
  docked: "min-w-0 flex-1",
} as const;

/** A tab's own classes; the floating tab is 62 px high and draws its focus ring on its lozenge instead. */
const TAB = {
  floating:
    "group relative flex min-h-15.5 flex-col items-center justify-center gap-0.5 px-1 outline-none data-[disabled]:opacity-(--disabled-opacity)",
  docked:
    "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] px-1 text-xs outline-none focus-visible:[outline-style:var(--focus-ring-style)] focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus data-[disabled]:opacity-(--disabled-opacity)",
} as const;

/** A tab's text colour (and, docked, weight) by look and state; the other tabs are `foreground`, never `muted`. */
const TAB_TONE = {
  floating: { current: "text-accent-soft-foreground", other: "text-foreground" },
  docked: {
    current: "font-medium text-accent-soft-foreground",
    other: "text-foreground",
  },
} as const;

/** The lozenge behind a floating tab's icon and label: 54 px high, the focus ring and the colour change live here. */
const LOZENGE =
  "absolute inset-x-0 inset-y-1 rounded-[var(--radius-pill)] transition-colors duration-(--duration-fast) group-data-[focus-visible]:[outline-style:var(--focus-ring-style)] group-data-[focus-visible]:outline-(length:--focus-ring-width) group-data-[focus-visible]:outline-focus motion-reduce:transition-none";

/** The lozenge fill: the current tab's `accent-soft`, or a `default` wash while another tab is hovered or pressed. */
const LOZENGE_TONE = {
  current: "bg-accent-soft forced-colors:border",
  other: "group-data-[hovered]:bg-default group-data-[pressed]:bg-default",
} as const;

/** The icon box: 24 px; the pill's icon is 24 px, the docked bar's 20 px. */
const ICON = {
  floating: "relative flex size-6 items-center justify-center [&_svg]:size-6",
  docked: "relative flex size-6 items-center justify-center [&_svg]:size-5",
} as const;

/** The label: 10 px (`--text-3xs`) in the pill, semibold when current and medium otherwise. */
const LABEL = {
  floating: {
    current: "relative max-w-full truncate text-(length:--text-3xs) font-semibold",
    other: "relative max-w-full truncate text-(length:--text-3xs) font-medium",
  },
  docked: { current: "max-w-full truncate", other: "max-w-full truncate" },
} as const;

/** A bottom bar of up to five tabs. */
export function TabBar({
  items,
  label,
  position = "fixed",
  variant = "floating",
  className,
}: TabBarProps): ReactElement {
  const t = useUiText();
  const isFloating = variant === "floating";
  const clearance = isFloating ? FLOAT_CLEARANCE : DOCKED_CLEARANCE;
  const bar = (
    <nav
      aria-label={label ?? t(UI_KEYS.ui.tab_bar.label)}
      data-slot="tab-bar"
      data-variant={variant}
      data-position={position}
      className={cn(
        // The tab-bar role (glass in both families); the material layer owns the blur (ADR 0320 decision 11).
        "material-role-tab-bar",
        ROOT[variant][position],
        className,
      )}
    >
      <ul className={ROW[variant]}>
        {items.slice(0, 5).map((item) => {
          const isCurrent = currentStateOf(item) !== "none";
          const state = isCurrent ? "current" : "other";
          const name = item.badge === undefined ? item.label : `${item.label}, ${item.badge}`;
          return (
            <li key={item.id} className={CELL[variant]}>
              <Link
                aria-label={name}
                {...(isCurrent ? { "aria-current": "page" as const } : {})}
                {...(item.href && !item.isDisabled ? { href: item.href } : {})}
                {...(item.onPress ? { onPress: item.onPress } : {})}
                isDisabled={item.isDisabled ?? false}
                className={cn(TAB[variant], TAB_TONE[variant][state]) ?? ""}
              >
                {isFloating ? (
                  <span aria-hidden className={`${LOZENGE} ${LOZENGE_TONE[state]}`} />
                ) : null}
                <span aria-hidden className={ICON[variant]}>
                  <SlotIcon icon={item.icon} />
                  {item.badge === undefined ? null : (
                    // The count is drawn by CSS: as text it sits before the label, so the visible text no longer
                    // matched the name "Orders, 3" (axe label-content-name-mismatch).
                    <span
                      data-count={item.badge}
                      className="absolute -end-2 -top-1 min-w-4 rounded-[var(--radius-pill)] bg-danger px-1 text-center text-(length:--text-3xs) leading-4 font-semibold text-danger-foreground tabular-nums before:content-[attr(data-count)]"
                    />
                  )}
                </span>
                <span aria-hidden className={LABEL[variant][state]}>
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
  if (position !== "fixed") return bar;
  return (
    <>
      {bar}
      <div aria-hidden className={`md:hidden ${clearance}`} />
    </>
  );
}
