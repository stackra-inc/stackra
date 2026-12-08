/**
 * Stackra file contract:
 * Purpose: the web `BottomDock`: a panel along the bottom of a desktop app's main area, 220 px tall by default. Its
 *          36 px head holds the tabs (28 px each: the words and an optional count, on HeroUI v3's Tabs), then the app's
 *          own actions, a collapse button and, with `onClose`, a close button; under it the selected tab's panel, which
 *          the app draws (`renderPanel(id)`), scrolls inside. A window splitter on the top edge resizes it from 120 to
 *          480 px: a drag lands on 120, 220 or 360 when it comes within 8 px, Up and Down move the edge 8 px, Shift with
 *          them goes to the next step, Home and End to the lowest and highest, and a double-click goes back to the
 *          starting height. The collapse button folds the dock to its head and back. With `tabMenu`, a right-click on a
 *          tab, or Shift+F10 or the menu key on the focused one, opens the app's menu for that tab (`ContextMenu`), where
 *          "Move to" the other places that hold tabs lives.
 * Boundary: web only: a phone has no dock; there the app shows the same tabs one at a time, in a sheet or a screen of
 *           their own with a switcher. The selection, the height and the collapsed state are each controlled or the
 *           dock's own; the tabs are the app's, named by stable ids, so one can move to another place, which is the
 *           app's to do. The tab list is React Aria's (the arrows, Home and End move and select). A right-click off a
 *           tab, or on one with an empty menu, leaves the browser's own menu. A count is drawn only above zero and is
 *           read in the tab's name ("Problems, 3 items"). The selected tab is tinted, in the foreground colour and a heavier
 *           weight, so colour is never the only sign. The splitter is the shared `useResizeHandle` on the block axis and
 *           the height the shared `usePaneWidth`; there is no splitter while folded, and the folded body stays mounted
 *           but hidden. Logical sides only, so right-to-left mirrors the head; the edge moves up and down, so it never
 *           mirrors. React Aria draws the head a second time into an inert copy to build its tab collection, so the
 *           app's actions render twice; the panel does not.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (HeroUI v3 on web); WAI-ARIA 1.2 tabs and window splitter
 *          patterns; WCAG 2.2 SC 1.3.1, 1.4.1, 2.1.1, 2.4.7, 2.5.7 and 4.1.2; STA-3811 (the bottom dock).
 */
import { cn, Tabs as HeroTabs } from "@heroui/react";
import { type KeyboardEvent, type ReactElement, type SyntheticEvent, useId, useState } from "react";

import { BOTTOM_DOCK_KEYS } from "#core/constants/bottom-dock-keys.constant";
import { BOTTOM_DOCK_SIZE } from "#core/constants/bottom-dock-size.constant";
import { isolateText } from "#core/functions/isolate-text.function";
import { nextBottomDockSize } from "#core/functions/next-bottom-dock-size.function";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { snapBottomDockSize } from "#core/functions/snap-bottom-dock-size.function";
import type { BottomDockProps } from "#react/bottom-dock/bottom-dock.props";
import { ContextMenu } from "#react/context-menu/context-menu";
import { useNumberFormat } from "#react/hooks/use-number-format";
import { usePaneWidth } from "#react/hooks/use-pane-width";
import { useResizeHandle } from "#react/hooks/use-resize-handle";
import { useUiText } from "#react/hooks/use-ui-text";
import { IconButton } from "#react/icon-button/icon-button";

/** The dock's keys. */
const K = BOTTOM_DOCK_KEYS.ui.bottom_dock;

/** Where Shift with an arrow key moves the dock: up to the next step, or down to the one before. */
const SHIFT_STEPS: Readonly<Record<string, 1 | -1>> = Object.freeze({ ArrowUp: 1, ArrowDown: -1 });

/** The splitter: an 8 px strip centred on the top border, which shows a 2 px line while hovered or focused. */
const HANDLE = [
  "absolute inset-x-0 top-0 z-(--z-raised) h-2 -translate-y-1/2 cursor-row-resize touch-none outline-none",
  "after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-transparent after:transition-colors",
  "motion-reduce:after:transition-none hover:after:h-0.5 hover:after:bg-accent",
  "focus-visible:after:h-0.5 focus-visible:after:bg-focus",
].join(" ");

/** A tab: 28 px, muted; the selected one tinted, in its foreground colour and medium weight. */
const TAB = [
  "h-7 w-auto shrink-0 gap-2 px-2 font-normal text-muted",
  "data-[selected=true]:bg-accent-soft data-[selected=true]:font-medium data-[selected=true]:text-accent-soft-foreground",
].join(" ");

/** The count after a tab's words: a small neutral chip in tabular figures. */
const COUNT =
  "min-w-5 rounded-[var(--radius-control-inner)] bg-default px-1 text-center text-xs font-semibold tabular-nums text-foreground";

/** The id of the tab an event started on, if it started on one. */
const tabIdOf = (target: EventTarget): string | undefined =>
  target instanceof Element
    ? target.closest<HTMLElement>("[data-tab-id]")?.dataset["tabId"]
    : undefined;

/** True for the keys that open a menu from the keyboard: the menu key, and Shift+F10. */
const isMenuKey = (event: KeyboardEvent<HTMLElement>): boolean =>
  event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");

/** A panel along the bottom of the main area: tabs and the app's actions over the selected tab's panel. */
export function BottomDock({
  tabs,
  renderPanel,
  selectedId,
  defaultSelectedId,
  onSelectionChange,
  actions,
  onClose,
  tabMenu,
  onTabAction,
  label,
  size,
  defaultSize = BOTTOM_DOCK_SIZE.default,
  minSize = BOTTOM_DOCK_SIZE.min,
  maxSize = BOTTOM_DOCK_SIZE.max,
  onSizeChange,
  isCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  id,
  className,
  style,
  ...rest
}: BottomDockProps): ReactElement {
  const t = useUiText();
  const format = useNumberFormat();
  const ownId = useId();
  const dockId = id ?? ownId;
  const bodyId = `${dockId}-body`;
  const name = label ?? t(K.label);

  // The selection: the app's, or the dock's own; a tab that has left the list gives way to the first.
  const [ownSelected, setOwnSelected] = useState(defaultSelectedId);
  const chosen = selectedId ?? ownSelected;
  const selected = tabs.some((tab) => tab.id === chosen) ? chosen : tabs[0]?.id;
  const select = (next: string) => {
    setOwnSelected(next);
    onSelectionChange?.(next);
  };

  const [ownCollapsed, setOwnCollapsed] = useState(defaultCollapsed);
  const folded = isCollapsed ?? ownCollapsed;
  const toggle = () => {
    setOwnCollapsed(!folded);
    onCollapsedChange?.(!folded);
  };

  // The tab whose menu opens: the one a right-click or the keyboard aimed at. Off a tab, or on one whose menu is
  // empty, the event stops here and the browser's own menu opens.
  const [menuId, setMenuId] = useState<string>();
  const menuTab = tabs.find((tab) => tab.id === menuId);
  const aim = (event: SyntheticEvent) => {
    const aimed = tabIdOf(event.target);
    if (aimed === undefined || (tabMenu?.(aimed) ?? []).length === 0) event.stopPropagation();
    else setMenuId(aimed);
  };

  const pane = usePaneWidth({
    width: size,
    defaultWidth: defaultSize,
    minWidth: minSize,
    maxWidth: maxSize,
    onWidthChange: onSizeChange,
  });
  const handlers = useResizeHandle({
    width: pane.width,
    minWidth: minSize,
    maxWidth: maxSize,
    edge: "start",
    axis: "block",
    step: BOTTOM_DOCK_SIZE.arrowStep,
    resizing: "[data-slot=bottom-dock]",
    onResize: pane.setWidth,
    onDrag: (next) => pane.setWidth(snapBottomDockSize(next, minSize, maxSize)),
  });
  const splitter = {
    ...handlers,
    // Shift with Up or Down goes to the next step; every other key is the shared splitter's.
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const direction = event.shiftKey ? SHIFT_STEPS[event.key] : undefined;
      if (direction === undefined) {
        handlers.onKeyDown(event);
        return;
      }
      event.preventDefault();
      pane.setWidth(nextBottomDockSize(pane.width, direction, minSize, maxSize));
    },
    onDoubleClick: () => pane.setWidth(defaultSize),
  };

  const list = (
    <HeroTabs.List
      aria-label={name}
      className="min-w-0 flex-1 gap-1 overflow-x-auto p-0 [scrollbar-width:none]"
    >
      {tabs.map((tab) => {
        const count = tab.count ?? 0;
        return (
          <HeroTabs.Tab
            key={tab.id}
            id={tab.id}
            data-tab-id={tab.id}
            className={TAB}
            // The count is in the name, worded and in the reader's language; the chip itself is not read.
            {...(count > 0
              ? { "aria-label": t(K.tab_count, { label: isolateText(tab.label), count }) }
              : {})}
          >
            <span className="truncate">{tab.label}</span>
            {count > 0 ? (
              <span aria-hidden="true" className={COUNT}>
                {format(count)}
              </span>
            ) : null}
          </HeroTabs.Tab>
        );
      })}
    </HeroTabs.List>
  );

  return (
    <section
      {...rest}
      id={dockId}
      aria-label={name}
      data-slot="bottom-dock"
      {...(folded ? { "data-collapsed": "true" } : {})}
      className={cn(
        "relative flex shrink-0 flex-col border-t border-separator bg-surface",
        className,
      )}
      style={folded ? style : { ...style, height: pane.width }}
    >
      {folded ? null : (
        <div
          {...splitter}
          role="separator"
          aria-orientation="horizontal"
          aria-label={t(K.resize)}
          aria-controls={dockId}
          aria-valuemin={minSize}
          aria-valuemax={maxSize}
          aria-valuenow={pane.width}
          tabIndex={0}
          data-slot="bottom-dock-handle"
          className={HANDLE}
        />
      )}
      <HeroTabs
        className="flex min-h-0 flex-1 flex-col gap-0"
        {...omitUndefined({ selectedKey: selected })}
        onSelectionChange={(key) => select(String(key))}
      >
        <div
          data-slot="bottom-dock-head"
          className={cn(
            "flex h-9 shrink-0 items-center gap-1 ps-2 pe-1",
            !folded && "border-b border-separator",
          )}
        >
          {tabMenu ? (
            <ContextMenu
              className="min-w-0 flex-1"
              label={t(K.tab_menu, { label: isolateText(menuTab?.label ?? name) })}
              sections={menuTab === undefined ? [] : tabMenu(menuTab.id)}
              onAction={(action) => {
                if (menuTab !== undefined) onTabAction?.(menuTab.id, action);
              }}
            >
              <div
                className="flex min-w-0"
                onContextMenuCapture={aim}
                onKeyDownCapture={(event) => {
                  if (isMenuKey(event)) aim(event);
                }}
              >
                {list}
              </div>
            </ContextMenu>
          ) : (
            list
          )}
          <div className="flex shrink-0 items-center gap-1">
            {actions}
            <IconButton
              size="sm"
              variant="ghost"
              icon={folded ? "chevron-up" : "chevron-down"}
              label={t(folded ? K.expand : K.collapse)}
              aria-expanded={!folded}
              aria-controls={bodyId}
              onPress={toggle}
            />
            {onClose ? (
              <IconButton size="sm" variant="ghost" icon="x" label={t(K.close)} onPress={onClose} />
            ) : null}
          </div>
        </div>
        <div
          id={bodyId}
          hidden={folded}
          className={folded ? "hidden" : "flex min-h-0 flex-1 flex-col"}
        >
          {selected === undefined ? null : (
            <HeroTabs.Panel
              id={selected}
              className="mt-0 min-h-0 flex-1 overflow-auto px-3 py-2 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
            >
              {renderPanel(selected)}
            </HeroTabs.Panel>
          )}
        </div>
      </HeroTabs>
    </section>
  );
}
