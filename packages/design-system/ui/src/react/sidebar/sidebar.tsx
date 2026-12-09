/**
 * Stackra file contract:
 * Purpose: the web `Sidebar`: the console's side column of navigation. Drawn from `items` it stacks `startContent` (a
 *          brand or workspace switcher, and a new action) beside its collapse toggle, an optional filter box, the places
 *          as groups and entries (the one `nav` landmark, scrolling when long) or loading rows, and `endContent` (the
 *          user menu); composed, it draws its parts: `Sidebar.Header`, `Sidebar.Content` with `Sidebar.Group`,
 *          `Sidebar.Menu` and `Sidebar.MenuItem`, `Sidebar.Footer` and `Sidebar.Rail`. From `items` it has three
 *          layouts (`layout`): `grouped` (the places under their headings, the open place's pages under it),
 *          `two-level` (a NavigationRail of the places beside a column of the open place's pages, the user menu at the
 *          rail's foot) and `workspace` (grouped, with the `todayCard` on top). It has three looks (`variant`: flush,
 *          floating, inset) and folds by fold state (`state`: open, folded to the 52 px strip of the places in every
 *          layout, or hidden, peeking from its edge on hover) or by the older `collapsible` modes; it has
 *          expand-on-hover, a resizable width, the rows' `density`, the Cmd/Ctrl+B shortcut, the person's pin and a
 *          stored state. Below the mobile breakpoint it becomes a Drawer from the start edge, with its rail beside it.
 * Boundary: HeroUI has no sidebar; this is built on React Aria links and buttons, the house Drawer, Tooltip, Chip,
 *           SearchField, Skeleton and NavigationRail. The state is a `SidebarProvider`'s when one is around it (so a
 *           trigger in the page header drives it), else its own. The width moves with `motion` full only, so
 *           `html[data-motion]` and the system's reduced motion stop it. Inside a Drawer (AppShell's) it is never a
 *           drawer of its own. It sits on the logical start edge and every side, edge and icon follows right-to-left.
 *           It never folds itself to make room: that is the app's layout, which reads the pin (`data-pinned` marks it).
 *           A composed sidebar takes its strip from `rail` and draws its own Today card.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0317 (decisions 1, 4 and 5); ADR 0060
 *          (right-to-left); ADR 0469 (clean-room); WCAG 2.2 SC 1.3.1, 2.1.1, 2.4.3, 2.5.8 and 4.1.2; owner request
 *          2026-10-29 (STA-1371, robust sidebar); STA-3811 (the owner's rail decision, 2026-12-09).
 */
import { cn } from "@heroui/react";
import {
  use,
  useRef,
  type CSSProperties,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";

import { filterNavigationItems } from "#core/functions/filter-navigation-items.function";
import { openPlaceOf } from "#core/functions/open-place-of.function";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { useMotion } from "#react/design-system-provider/use-motion";
import { Drawer } from "#react/drawer/drawer";
import { useUiText } from "#react/hooks/use-ui-text";
import { NavigationRail } from "#react/navigation-rail/navigation-rail";
import { SidebarContent } from "#react/sidebar/sidebar-content";
import { SidebarContext } from "#react/sidebar/sidebar-context";
import { SidebarFooter } from "#react/sidebar/sidebar-footer";
import { SidebarGroup } from "#react/sidebar/sidebar-group";
import { SidebarHeader } from "#react/sidebar/sidebar-header";
import { SidebarInset } from "#react/sidebar/sidebar-inset";
import { SidebarItems } from "#react/sidebar/sidebar-items";
import { SidebarMenu } from "#react/sidebar/sidebar-menu";
import { SidebarMenuItem } from "#react/sidebar/sidebar-menu-item";
import { SidebarMenuSkeleton } from "#react/sidebar/sidebar-menu-skeleton";
import { SidebarProvider } from "#react/sidebar/sidebar-provider";
import { SidebarRail } from "#react/sidebar/sidebar-rail";
import { SidebarSearch } from "#react/sidebar/sidebar-search";
import { SidebarSeparator } from "#react/sidebar/sidebar-separator";
import { SidebarTrigger } from "#react/sidebar/sidebar-trigger";
import type { SidebarProps } from "#react/sidebar/sidebar.props";
import { useSidebarState } from "#react/sidebar/use-sidebar-state";

/**
 * The folded width in pixels: the 52 px strip of the places (a 40 px button and 6 px either side), plus the 0.5 rem
 * frame on each side of a floating or inset sidebar.
 */
const RAIL = { sidebar: 52, floating: 68, inset: 68 } as const;

/** The width of a NavigationRail beside the column, in pixels. */
const STRIP = 52;

/** The card each look draws the sidebar's content in. */
const CARD = {
  // The sidebar role: solid in studio, glass over the ambient field in front (ADR 0320 as amended 2026-10-31).
  sidebar: "material-role-sidebar border-e border-separator text-(--sidebar-foreground)",
  floating: "material-role-sidebar rounded-[var(--radius-container)] border border-separator",
  inset: "",
} as const;

/** How many placeholder rows stand in for the `items` while they load. */
const LOADING_ROWS = 6;

/** How long the pointer rests on a collapsed rail before it opens in full, in milliseconds. */
const PEEK_DELAY = 200;

/** The sidebar root. */
// oxlint-disable-next-line react/only-export-components -- the compound is Object.assign(Root, parts), so the export is the root function, which React Refresh takes as a component; the boundary holds (rule-gap B-6)
function SidebarRoot({
  items,
  label,
  startContent,
  endContent,
  isSearchable = false,
  isLoading = false,
  isCollapsible,
  layout,
  variant,
  collapsible,
  isCollapsed,
  defaultCollapsed,
  onCollapsedChange,
  state: foldState,
  defaultState,
  onStateChange,
  isMobileOpen,
  defaultMobileOpen,
  onMobileOpenChange,
  collapseBelow,
  keyboardShortcut,
  isExpandOnHover,
  isResizable,
  width,
  defaultWidth,
  minWidth,
  maxWidth,
  onWidthChange,
  storageKey,
  density,
  isPinned,
  defaultPinned,
  onPinnedChange,
  rail,
  todayCard,
  children,
  className,
  style,
  ...rest
}: SidebarProps): ReactElement {
  const t = useUiText();
  const motion = useMotion();
  const provided = use(SidebarContext);
  // Always called (hooks keep their order); a provider's state wins, and then this one binds no shortcut.
  const own = useSidebarState(
    {
      layout,
      variant,
      collapsible: isCollapsible === false ? "none" : collapsible,
      isCollapsed,
      defaultCollapsed,
      onCollapsedChange,
      state: foldState,
      defaultState,
      onStateChange,
      isMobileOpen,
      defaultMobileOpen,
      onMobileOpenChange,
      collapseBelow,
      keyboardShortcut: provided === null ? keyboardShortcut : false,
      isExpandOnHover,
      isResizable,
      width,
      defaultWidth,
      minWidth,
      maxWidth,
      onWidthChange,
      storageKey,
      density,
      isPinned,
      defaultPinned,
      onPinnedChange,
    },
    false,
  );
  const state = provided ?? own;
  const peek = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const look = state.variant;
  const isOffcanvas = state.collapsible === "offcanvas";
  const isAway = isOffcanvas && state.isCollapsed && !state.isMobile && !state.isPeeking;
  // In two levels the rail lists the places, the user menu at its foot, and the column the open place's pages.
  const twoLevelItems = state.layout === "two-level" ? items : undefined;
  const isTwoLevel = twoLevelItems !== undefined;
  const place = twoLevelItems === undefined ? undefined : openPlaceOf(twoLevelItems);
  const hasToggle = state.collapsible !== "none" && !state.isMobile;
  const strip =
    rail ??
    (twoLevelItems === undefined ? undefined : (
      <NavigationRail
        items={twoLevelItems}
        label={label}
        // The toggle leads the strip, which stays when the column folds, so focus stays on it both ways.
        startContent={hasToggle ? <SidebarTrigger /> : undefined}
        endContent={endContent}
      />
    ));
  // A `rail` of null or false draws nothing, so it is no strip.
  const hasStrip = strip !== undefined && strip !== null && strip !== false;

  let body: ReactNode = children;
  if (items !== undefined) {
    const listed = isTwoLevel ? (place?.children ?? []) : items;
    const shown = filterNavigationItems(listed, state.query);
    const listLabel = isTwoLevel ? place?.label : label;
    // In two levels the toggle is the strip's.
    const hasHeaderToggle = hasToggle && !isTwoLevel;
    const hasHeader = startContent !== undefined || hasHeaderToggle || isSearchable;
    const hasToday = state.layout === "workspace" && todayCard !== undefined && !state.isRail;
    body = (
      <>
        {hasHeader ? (
          <SidebarHeader>
            <div className={cn("flex items-center gap-2", state.isRail ? "flex-col" : "")}>
              {startContent === undefined ? null : (
                <div className={cn("min-w-0", state.isRail ? "" : "flex-1")}>{startContent}</div>
              )}
              {hasHeaderToggle ? (
                <SidebarTrigger className={state.isRail ? "" : "ms-auto"} />
              ) : null}
            </div>
            {isSearchable ? <SidebarSearch /> : null}
          </SidebarHeader>
        ) : null}
        {hasToday ? (
          <div data-slot="sidebar-today" className="shrink-0 px-2 pb-1">
            {todayCard}
          </div>
        ) : null}
        <SidebarContent {...(listLabel === undefined ? {} : { label: listLabel })}>
          {isLoading ? (
            <SidebarGroup>
              <span role="status" className="sr-only">
                {t(UI_KEYS.ui.sidebar.loading)}
              </span>
              <SidebarMenu>
                {Array.from({ length: LOADING_ROWS }, (_, index) => (
                  <SidebarMenuSkeleton key={index} />
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ) : shown.length === 0 && state.query !== "" ? (
            <p role="status" className="px-3 py-2 text-sm text-muted">
              {t(UI_KEYS.ui.sidebar.no_results)}
            </p>
          ) : (
            <SidebarItems items={shown} isFiltered={state.query !== ""} />
          )}
        </SidebarContent>
        {endContent === undefined || isTwoLevel ? null : (
          <SidebarFooter>{endContent}</SidebarFooter>
        )}
        {state.isResizable ? <SidebarRail /> : null}
      </>
    );
  }

  if (state.isMobile) {
    /** Closes the drawer when an entry inside it is chosen; a click on anything else leaves it open. */
    const closeOnEntry = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-navigation-item]"))
        state.setMobileOpen(false);
    };
    return (
      <SidebarContext value={state}>
        {/* A sidebar on its own has no header trigger to open it, so it leaves one in its place. */}
        {state.isProvided ? null : <SidebarTrigger />}
        <Drawer
          isOpen={state.isMobileOpen}
          onOpenChange={state.setMobileOpen}
          placement="start"
          size="sm"
          label={label ?? t(UI_KEYS.ui.app_shell.navigation)}
        >
          <Drawer.Body
            className={hasStrip ? "flex min-h-0 flex-row p-0" : "flex min-h-0 flex-col p-0"}
          >
            {/* The strip beside the panel: choosing a place there shows its pages and keeps the drawer open. */}
            {strip}
            {/* The capture phase, because React Aria's press handling stops an entry's click from bubbling. */}
            {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- delegation only */}
            <div
              id={state.panelId}
              data-slot="sidebar-panel"
              className="flex min-h-0 min-w-0 flex-1 flex-col"
              onClickCapture={closeOnEntry}
            >
              {body}
            </div>
          </Drawer.Body>
        </Drawer>
      </SidebarContext>
    );
  }

  const startPeek = () => {
    if (!state.isPeekable) return;
    clearTimeout(peek.current);
    peek.current = setTimeout(() => state.setPeeking(true), PEEK_DELAY);
  };
  const endPeek = () => {
    clearTimeout(peek.current);
    if (state.isPeeking) state.setPeeking(false);
  };
  // Open beside a rail, the column is the rail and the panel; folded, the rail alone (the panel's card is hidden).
  const stripWidth = hasStrip ? STRIP : 0;
  const outerWidth = state.isCollapsed ? (isOffcanvas ? 0 : RAIL[look]) : state.width + stripWidth;
  const moves = motion === "full";

  return (
    <SidebarContext value={state}>
      <div
        {...rest}
        data-slot="sidebar"
        data-state={state.isCollapsed ? "collapsed" : "expanded"}
        data-collapsed={state.isCollapsed ? "true" : undefined}
        data-collapsible={state.collapsible}
        data-fold={state.foldState}
        data-layout={state.layout}
        data-variant={look}
        data-pinned={state.isPinned ? "true" : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") startPeek();
        }}
        onPointerLeave={endPeek}
        style={
          {
            ...style,
            width: outerWidth,
            "--sidebar-width": `${state.width + stripWidth}px`,
          } as CSSProperties
        }
        className={cn(
          "relative h-full shrink-0",
          moves
            ? "transition-[width] duration-(--duration-moderate) ease-out motion-reduce:transition-none data-[resizing]:transition-none"
            : "",
          className,
        )}
      >
        {/* Hidden, the sidebar has no width: this edge is what the pointer rests on to make it peek. */}
        {isOffcanvas && state.isPeekable && !state.isPeeking ? (
          <div
            aria-hidden="true"
            data-slot="sidebar-peek-edge"
            className="absolute inset-y-0 start-0 z-(--z-sticky) w-2"
          />
        ) : null}
        <div
          id={state.panelId}
          data-slot="sidebar-panel"
          inert={isAway}
          className={cn(
            "absolute inset-y-0 start-0 flex",
            look === "sidebar" ? "" : look === "inset" ? "py-2 ps-2" : "p-2",
            state.isPeeking || isOffcanvas ? "w-[var(--sidebar-width)]" : "w-full",
            state.isPeeking ? "z-(--z-dock)" : "",
            isAway ? "-translate-x-full rtl:translate-x-full" : "translate-x-0",
            moves
              ? "transition-[translate,width] duration-(--duration-moderate) ease-out motion-reduce:transition-none"
              : "",
          )}
        >
          {strip}
          <div
            data-slot="sidebar-inner"
            hidden={hasStrip && state.isRail}
            className={cn(
              "flex min-h-0 flex-col overflow-hidden",
              hasStrip ? "min-w-0 flex-1" : "w-full",
              CARD[look],
              state.isPeeking ? "shadow-overlay" : "",
              state.isPeeking && look === "inset"
                ? "rounded-[var(--radius-container)] bg-surface"
                : "",
            )}
          >
            {body}
          </div>
        </div>
      </div>
    </SidebarContext>
  );
}

/** The parts of the compound. */
interface SidebarParts {
  /** The state owner and layout row; also exported as `SidebarProvider`. */
  readonly Provider: typeof SidebarProvider;
  /** The top block: the brand or a workspace switcher. */
  readonly Header: typeof SidebarHeader;
  /** The `nav` landmark that scrolls, holding groups and menus; the arrow keys move between entries. */
  readonly Content: typeof SidebarContent;
  /** A labelled block of menus, optionally folding, with an action at its heading's end. */
  readonly Group: typeof SidebarGroup;
  /** A list of entries. */
  readonly Menu: typeof SidebarMenu;
  /** One place: icon, label, badge, shortcut, action, active and disabled states, and a nested sub-menu. */
  readonly MenuItem: typeof SidebarMenuItem;
  /** A placeholder row while the menu loads. */
  readonly MenuSkeleton: typeof SidebarMenuSkeleton;
  /** A rule between blocks. */
  readonly Separator: typeof SidebarSeparator;
  /** The bottom block: usually the user menu. */
  readonly Footer: typeof SidebarFooter;
  /** The filter box. */
  readonly Search: typeof SidebarSearch;
  /** The strip on the inner edge: click to collapse, drag or arrow keys to resize, double click to reset. */
  readonly Rail: typeof SidebarRail;
  /** The toggle button, usable anywhere inside the provider. */
  readonly Trigger: typeof SidebarTrigger;
  /** The page beside the sidebar; a rounded card with the `inset` look. */
  readonly Inset: typeof SidebarInset;
}

/**
 * A side column of navigation. Draw it from `items`, or compose its parts as children; put it in a `SidebarProvider`
 * with a `Sidebar.Inset` to drive it from a `Sidebar.Trigger` in the page header and to have it become a drawer on a
 * phone. Fold it with `state` and `onStateChange` (open, folded, hidden), or collapse it with `isCollapsed` and
 * `onCollapsedChange`; arrange it with `layout`.
 */
export const Sidebar: typeof SidebarRoot & SidebarParts = Object.assign(SidebarRoot, {
  Provider: SidebarProvider,
  Header: SidebarHeader,
  Content: SidebarContent,
  Group: SidebarGroup,
  Menu: SidebarMenu,
  MenuItem: SidebarMenuItem,
  MenuSkeleton: SidebarMenuSkeleton,
  Separator: SidebarSeparator,
  Footer: SidebarFooter,
  Search: SidebarSearch,
  Rail: SidebarRail,
  Trigger: SidebarTrigger,
  Inset: SidebarInset,
});
