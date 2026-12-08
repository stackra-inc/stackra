/**
 * Stackra file contract:
 * Purpose: the web `EditorTabs`, the 36 px strip of closable document tabs over a workbench, on React Aria's tabs. A
 *          tab draws an optional icon, its label (to 260 px, then an ellipsis) and an unsaved dot, with a 24 px close
 *          button named "Close <label>"; the selected tab is raised, bold and under a 2 px accent line. A "+" and the
 *          app's own actions end the strip, and the selected tab's content sits in its panel below. Tabs that do not
 *          fit scroll sideways, the selected one scrolls into view, and an "All tabs" menu lists every tab while they
 *          overflow.
 * Boundary: the keys: the arrows move and select and Home and End jump (React Aria's tab list); Delete or Backspace
 *           closes the tab; Alt (Option) with Left or Right moves it one place, said in a polite live region; Shift+F10
 *           or the menu key opens its menu (Move left, Move right, Move to each other host, Close), as a right-click
 *           does; the middle button closes it. A tab's children are presentational, so a button may not sit inside
 *           one: each close button sits outside the tab list, over its tab's end in the same grid column, and out of
 *           the tab order (Delete is the keyboard's close). A pointer drags a tab within the strip, or onto another
 *           host's strip under the same `TabHosts`, with React Aria's `useDrag` and `useDrop`. Its tab list takes no
 *           drag and drop hooks (react-aria-components 1.22), and a drag started from the keyboard would take Enter and
 *           a screen reader's click from the tab, which select it, so the keyboard moves tabs with Alt and the arrows
 *           or the menu instead. The app owns the tabs: closing, adding and moving only report; an uncontrolled
 *           selection moves to the neighbour itself when the selected tab leaves. Web only: on a phone the app shows
 *           one zone at a time with a switcher.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (React Aria on web); ADR 0313; WAI-ARIA 1.2 tabs pattern; WCAG
 *          2.2 SC 1.4.1, 2.1.1, 2.5.7 and 4.1.3; STA-3811.
 */
import { cn } from "@heroui/react";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Tab,
  TabList,
  TabPanel,
  Tabs as AriaTabs,
  useDrop,
  useLocale,
} from "react-aria-components";

import type { MenuLeafItem } from "#contracts/types/menu-leaf-item.type";
import type { MenuSection } from "#contracts/types/menu-section.type";
import { EDITOR_TABS_KEYS } from "#core/constants/editor-tabs-keys.constant";
import { NAVIGATION_KEYS } from "#core/constants/navigation-keys.constant";
import { dropIndexOf } from "#core/functions/drop-index-of.function";
import { isolateText } from "#core/functions/isolate-text.function";
import { reorderItems } from "#core/functions/reorder-items.function";
import { selectionAfterClose } from "#core/functions/selection-after-close.function";
import { ContextMenu } from "#react/context-menu/context-menu";
import { EditorTabLabel } from "#react/editor-tabs/editor-tab-label";
import type { EditorTabsProps } from "#react/editor-tabs/editor-tabs.props";
import { useUiText } from "#react/hooks/use-ui-text";
import { IconButton } from "#react/icon-button/icon-button";
import { Menu } from "#react/menu/menu";
import { TabHostsContext } from "#react/tab-hosts/tab-hosts-context";
import { VisuallyHidden } from "#react/visually-hidden/visually-hidden";

/** The strip's own keys. */
const K = EDITOR_TABS_KEYS.ui.editor_tabs;

/** "Close {tab}", the words `Tabs` closes with. */
const CLOSE = NAVIGATION_KEYS.ui.tabs.close;

/** A tab menu's entry that moves the tab to another host carries this before the host's id. */
const TO_HOST = "host:";

/** The theme's focus ring, drawn inside the element so the strip's scrolling never clips it. */
const RING =
  "data-[focus-visible]:[outline-style:var(--focus-ring-style)] data-[focus-visible]:outline-(length:--focus-ring-width) data-[focus-visible]:-outline-offset-2 data-[focus-visible]:outline-focus";

/**
 * One tab: muted until hovered or selected. The selected tab is raised, bold and under a 2 px accent line, never told
 * by colour alone; a drag shows a 2 px accent line on the side the dragged tab would land.
 */
const TAB = [
  "relative flex max-w-65 cursor-default items-stretch border-e border-separator text-sm text-muted outline-none",
  "transition-colors motion-reduce:transition-none",
  "[&[data-hovered]:not([data-selected])]:bg-default [&[data-hovered]:not([data-selected])]:text-foreground",
  "data-[selected]:bg-surface data-[selected]:font-semibold data-[selected]:text-foreground",
  "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-accent before:opacity-0 data-[selected]:before:opacity-100",
  "after:pointer-events-none after:absolute after:inset-y-1 after:hidden after:w-0.5 after:bg-accent",
  "data-[drop=before]:after:start-0 data-[drop=before]:after:block data-[drop=after]:after:end-0 data-[drop=after]:after:block",
  RING,
].join(" ");

/** The selected tab's panel, and the empty state's place: the rest of the height, scrolling their own content. */
const PANEL = `relative min-h-0 overflow-auto outline-none ${RING}`;

/** The id of the tab an event comes from (the tab itself, or its close button), if any. */
const tabIdOf = (target: EventTarget | null): string | undefined =>
  target instanceof Element
    ? target.closest<HTMLElement>("[data-tab-id]")?.dataset["tabId"]
    : undefined;

/** The strip's tab elements, in strip order. */
const tabsIn = (strip: HTMLElement | null): readonly HTMLElement[] =>
  strip ? [...strip.querySelectorAll<HTMLElement>("[role=tab][data-tab-id]")] : [];

/** One of the strip's tab elements, by id. */
const tabIn = (strip: HTMLElement | null, id: string | undefined): HTMLElement | undefined =>
  tabsIn(strip).find((tab) => tab.dataset["tabId"] === id);

/** Each tab's centre on screen, in strip order. */
const centresIn = (strip: HTMLElement | null): readonly number[] =>
  tabsIn(strip).map((tab) => {
    const box = tab.getBoundingClientRect();
    return box.left + box.width / 2;
  });

/** True for the keys that open a context menu. */
const isMenuKey = (event: KeyboardEvent): boolean =>
  event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");

/** A middle press would start the browser's autoscroll; on a tab, the click that follows closes it instead. */
const stopAutoscroll = (event: MouseEvent<HTMLDivElement>) => {
  if (event.button === 1 && tabIdOf(event.target) !== undefined) event.preventDefault();
};

/** The closable document tabs over a workbench, with the selected tab's panel under them. */
export function EditorTabs({
  items,
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  children,
  emptyState,
  label,
  onClose,
  onAdd,
  onReorder,
  host,
  actions,
  className,
  ...rest
}: EditorTabsProps): ReactElement {
  const t = useUiText();
  const isRtl = useLocale().direction === "rtl";
  const baseId = useId();
  const hosts = useContext(TabHostsContext);
  const strip = useRef<HTMLDivElement>(null);
  // React Aria also draws the strip into an inert <template> to build its tab collection; only the page's copy counts.
  const attachStrip = useCallback((node: HTMLDivElement | null) => {
    if (node === null || node.ownerDocument.defaultView !== null) strip.current = node;
  }, []);
  /** The tab to focus once the app has drawn a change: a moved tab, or the new selection after a close. */
  const refocus = useRef<string | undefined>(undefined);
  /** This strip's tab a drag carries, while one runs. */
  const dragged = useRef<string | null>(null);
  const [own, setOwn] = useState(defaultSelectedKeys?.[0]);
  const [menuTab, setMenuTab] = useState<string>();
  const [dropAt, setDropAt] = useState<number | null>(null);
  const [isOverflowing, setOverflowing] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const ids = items.map((item) => item.id);
  const chosen = selectedKeys ? selectedKeys[0] : own;
  const selected = chosen !== undefined && ids.includes(chosen) ? chosen : ids[0];
  const targets =
    hosts !== null && host !== undefined ? hosts.hosts.filter((each) => each.id !== host) : [];
  const canDrag = onReorder !== undefined || targets.length > 0;
  const labelOf = (id: string | undefined) => items.find((item) => item.id === id)?.label ?? "";

  const select = (id: string) => {
    setOwn(id);
    onSelectionChange?.([id]);
  };

  /** Moves an uncontrolled selection off a tab that leaves; after the keys or the menu, focus follows it. */
  const leave = (id: string, isKeyboard: boolean) => {
    const next = selectionAfterClose(items, id, selected === undefined ? [] : [selected]);
    if (isKeyboard) refocus.current = next[0];
    if (selectedKeys === undefined && next[0] !== selected) {
      setOwn(next[0]);
      onSelectionChange?.(next);
    }
  };

  const close = (id: string, isKeyboard: boolean) => {
    if (onClose === undefined) return;
    leave(id, isKeyboard);
    onClose(id);
  };

  /** Moves a tab one place left or right on screen (the strip runs the other way in right-to-left), and says where. */
  const nudge = (id: string, side: "left" | "right") => {
    const at = ids.indexOf(id);
    const isForward = (side === "right") !== isRtl;
    const neighbour = ids[at + (isForward ? 1 : -1)];
    if (onReorder === undefined || at < 0 || neighbour === undefined) return;
    const next = reorderItems(items, new Set([id]), neighbour, isForward ? "after" : "before").map(
      (item) => item.id,
    );
    refocus.current = id;
    setAnnouncement(
      t(K.moved, { tab: labelOf(id), position: next.indexOf(id) + 1, count: next.length }),
    );
    onReorder(next);
  };

  const moveTo = (id: string, to: string) => {
    if (hosts === null || host === undefined) return;
    leave(id, true);
    hosts.onMove({ tabId: id, from: host, to });
  };

  /** What a drag over the strip carries: one of its own tabs, or another host's tab under the same `TabHosts`. */
  const carried = (): { readonly tabId: string; readonly from?: string } | undefined => {
    if (dragged.current !== null)
      return onReorder === undefined ? undefined : { tabId: dragged.current };
    const away = hosts?.dragging();
    return away && host !== undefined && away.host !== host
      ? { tabId: away.tabId, from: away.host }
      : undefined;
  };
  const indexAt = (x: number) =>
    dropIndexOf(
      centresIn(strip.current),
      (strip.current?.getBoundingClientRect().left ?? 0) + x,
      isRtl,
    );
  const drop = (at: number) => {
    const drag = carried();
    setDropAt(null);
    if (drag === undefined) return;
    if (drag.from !== undefined) {
      if (host !== undefined)
        hosts?.onMove({ tabId: drag.tabId, from: drag.from, to: host, index: at });
      if (selectedKeys === undefined) setOwn(drag.tabId);
      return;
    }
    const target = ids[Math.min(at, ids.length - 1)];
    if (target === undefined) return;
    const next = reorderItems(
      items,
      new Set([drag.tabId]),
      target,
      at < ids.length ? "before" : "after",
    ).map((item) => item.id);
    if (next.some((id, index) => id !== ids[index])) onReorder?.(next);
  };
  const { dropProps, isDropTarget } = useDrop({
    ref: strip,
    isDisabled: !canDrag && host === undefined,
    getDropOperation: () => (carried() === undefined ? "cancel" : "move"),
    onDropMove: (event) => setDropAt(indexAt(event.x)),
    onDropExit: () => setDropAt(null),
    onDrop: (event) => drop(indexAt(event.x)),
  });
  const dragStart = (id: string) => {
    dragged.current = id;
    if (host !== undefined) hosts?.setDragging({ tabId: id, host });
  };
  const dragEnd = () => {
    dragged.current = null;
    if (hosts !== null && hosts.dragging()?.host === host) hosts.setDragging(null);
    setDropAt(null);
  };
  const dropSide = (index: number): "before" | "after" | undefined => {
    if (dropAt === index) return "before";
    return dropAt === items.length && index === items.length - 1 ? "after" : undefined;
  };

  // A tab moved, or the focused one closed: focus lands on the moved tab or the new selection once it is drawn.
  useLayoutEffect(() => {
    if (refocus.current === undefined) return;
    const tab = tabIn(strip.current, refocus.current);
    if (tab === undefined) return;
    refocus.current = undefined;
    if (tab !== tab.ownerDocument.activeElement) tab.focus();
  });

  // The selected tab scrolls into view, wherever it was opened or picked from.
  useLayoutEffect(() => {
    tabIn(strip.current, selected)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [selected]);

  // The "All tabs" menu shows while the tabs overflow the strip. The observer watches the strip and the grid of tabs in
  // it, and answers once as it starts watching.
  useLayoutEffect(() => {
    const box = strip.current;
    if (box === null || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => setOverflowing(box.scrollWidth > box.clientWidth));
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, []);

  // A tab's menu: the tab right-clicked or keyed, else the selected one.
  const menuId = menuTab !== undefined && ids.includes(menuTab) ? menuTab : selected;
  const menuAt = menuId === undefined ? -1 : ids.indexOf(menuId);
  const menuLabel = labelOf(menuId);
  const isLeftmost = isRtl ? menuAt === ids.length - 1 : menuAt <= 0;
  const isRightmost = isRtl ? menuAt <= 0 : menuAt === ids.length - 1;
  const moves: readonly MenuLeafItem[] = [
    ...(onReorder === undefined
      ? []
      : [
          { id: "left", label: t(K.move_left), isDisabled: isLeftmost },
          { id: "right", label: t(K.move_right), isDisabled: isRightmost },
        ]),
    ...targets.map((each) => ({
      id: `${TO_HOST}${each.id}`,
      label: t(K.move_to, { host: each.label }),
    })),
  ];
  const sections: readonly MenuSection[] = [
    ...(moves.length === 0
      ? []
      : [{ id: "move", title: t(K.menu, { tab: menuLabel }), isTitleHidden: true, items: moves }]),
    ...(onClose === undefined
      ? []
      : [
          {
            id: "close",
            title: t(CLOSE, { tab: menuLabel }),
            isTitleHidden: true,
            items: [{ id: "close", label: t(CLOSE, { tab: isolateText(menuLabel) }) }],
          },
        ]),
  ];
  const onMenuAction = (action: string) => {
    if (menuId === undefined) return;
    if (action === "left" || action === "right") nudge(menuId, action);
    else if (action === "close") close(menuId, true);
    else if (action.startsWith(TO_HOST)) moveTo(menuId, action.slice(TO_HOST.length));
  };

  const onKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    const id = tabIdOf(event.target);
    if (id === undefined) return;
    if (isMenuKey(event)) setMenuTab(id);
    const isClose = onClose !== undefined && (event.key === "Delete" || event.key === "Backspace");
    const isMove =
      onReorder !== undefined &&
      event.altKey &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight");
    if (!isClose && !isMove) return;
    // Caught on the way down, so React Aria's tab list never also moves the focus.
    event.preventDefault();
    event.stopPropagation();
    if (isClose) close(id, true);
    else nudge(id, event.key === "ArrowLeft" ? "left" : "right");
  };
  const onContextMenuCapture = (event: MouseEvent<HTMLDivElement>) => {
    const id = tabIdOf(event.target);
    // Off the tabs, the browser's own menu opens.
    if (id === undefined) event.stopPropagation();
    else setMenuTab(id);
  };
  const onAuxClick = (event: MouseEvent<HTMLDivElement>) => {
    const id = tabIdOf(event.target);
    if (event.button === 1 && id !== undefined) close(id, false);
  };

  const closeHint = `${baseId}-close`;
  const moveHint = `${baseId}-move`;
  const describedBy = [
    onClose === undefined ? "" : closeHint,
    onReorder === undefined ? "" : moveHint,
  ]
    .filter(Boolean)
    .join(" ");

  // One column per tab; each close button sits in its tab's column, over the tab's end. The grid stays without tabs, so
  // the overflow observer keeps watching it.
  const grid = (
    <div
      className="grid shrink-0"
      style={{ gridTemplateColumns: `repeat(${Math.max(items.length, 1)}, max-content)` }}
    >
      {items.length === 0 ? null : (
        <TabList
          aria-label={label ?? t(K.label)}
          className="col-span-full row-start-1 grid grid-cols-subgrid"
        >
          {items.map((item, index) => (
            <Tab
              key={item.id}
              id={item.id}
              data-tab-id={item.id}
              data-drop={dropSide(index)}
              {...(item.isUnsaved ? { "aria-label": t(K.unsaved, { tab: item.label }) } : {})}
              {...(describedBy === "" ? {} : { "aria-describedby": describedBy })}
              className={TAB}
            >
              <EditorTabLabel
                item={item}
                hasClose={onClose !== undefined}
                isDraggable={canDrag}
                onDragStart={() => dragStart(item.id)}
                onDragEnd={dragEnd}
              />
            </Tab>
          ))}
        </TabList>
      )}
      {onClose === undefined
        ? null
        : items.map((item, index) => (
            <IconButton
              key={item.id}
              icon="x"
              label={t(CLOSE, { tab: item.label })}
              variant="ghost"
              size="sm"
              excludeFromTabOrder
              preventFocusOnPress
              data-tab-id={item.id}
              onPress={() => close(item.id, false)}
              className="row-start-1 me-2 size-6 self-center justify-self-end text-muted"
              style={{ gridColumnStart: index + 1 }}
            />
          ))}
    </div>
  );

  const scroller = (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- reason: the strip only catches what bubbles from its tabs (Delete, Alt with an arrow, the menu keys, the middle button); the tabs and buttons are the controls
    <div
      ref={attachStrip}
      {...dropProps}
      data-slot="editor-tabs-scroller"
      data-drop-target={isDropTarget || undefined}
      className="flex min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] data-[drop-target]:bg-default"
      onKeyDownCapture={onKeyDownCapture}
      onContextMenuCapture={onContextMenuCapture}
      onMouseDown={stopAutoscroll}
      onAuxClick={onAuxClick}
    >
      {grid}
    </div>
  );

  // A grid: the strip's tabs and its end in the first row, the panel (or the empty state) under both. React Aria's tabs
  // draw everything inside them twice (once into an inert template, to build the collection), so the end, which holds
  // the app's own actions, sits outside them; their wrapper is `contents`, so the strip and panel stay grid items.
  return (
    <div
      {...rest}
      data-slot="editor-tabs"
      className={cn(
        "grid min-h-0 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)]",
        className,
      )}
    >
      <AriaTabs
        // Always controlled: while no tab is open, an empty key (no tab's id) selects nothing.
        selectedKey={selected ?? ""}
        onSelectionChange={(key) => select(String(key))}
        className="contents"
      >
        <div
          data-slot="editor-tabs-strip"
          className="col-start-1 row-start-1 flex h-9 min-w-0 items-stretch border-b border-separator bg-background"
        >
          <ContextMenu
            sections={sections}
            label={t(K.menu, { tab: menuLabel })}
            onAction={onMenuAction}
            isDisabled={sections.length === 0 || items.length === 0}
            className="flex min-w-0 flex-1"
          >
            {scroller}
          </ContextMenu>
        </div>
        {selected === undefined ? null : (
          <TabPanel id={selected} className={`col-span-2 row-start-2 ${PANEL}`}>
            {children}
          </TabPanel>
        )}
      </AriaTabs>
      <div
        data-slot="editor-tabs-end"
        className="col-start-2 row-start-1 flex h-9 items-center gap-1 border-b border-separator bg-background px-1"
      >
        {isOverflowing ? (
          <Menu
            sections={[
              {
                id: "tabs",
                title: t(K.all),
                isTitleHidden: true,
                items: items.map((item) => ({ id: item.id, label: item.label })),
              },
            ]}
            selectionMode="single"
            value={selected === undefined ? [] : [selected]}
            onAction={select}
            align="end"
          >
            <IconButton icon="chevron-down" label={t(K.all)} variant="ghost" size="sm" />
          </Menu>
        ) : null}
        {onAdd === undefined ? null : (
          <IconButton icon="plus" label={t(K.add)} variant="ghost" size="sm" onPress={onAdd} />
        )}
        {actions}
      </div>
      {selected === undefined ? (
        <div data-slot="editor-tabs-empty" className={`col-span-2 row-start-2 ${PANEL}`}>
          {emptyState}
        </div>
      ) : null}
      {onClose === undefined ? null : (
        <span id={closeHint} hidden>
          {t(K.close_hint)}
        </span>
      )}
      {onReorder === undefined ? null : (
        <>
          <span id={moveHint} hidden>
            {t(K.move_hint)}
          </span>
          <VisuallyHidden role="status">{announcement}</VisuallyHidden>
        </>
      )}
    </div>
  );
}
