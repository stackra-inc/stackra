/**
 * Stackra file contract:
 * Purpose: `useSidebarState`, the state machine behind `SidebarProvider` and a Sidebar drawn on its own: the collapsed
 *          state, or the fold state once the app uses it (`open`, `folded`, `hidden`), and the pin (each controlled,
 *          uncontrolled, or kept in local storage), the phone drawer, the width, the layout, the rows' density, the peek,
 *          the filter text, the keyboard shortcut and keeping focus when the sidebar slides away.
 * Boundary: a hook; it renders nothing. Inside a Drawer the sidebar is never a drawer of its own. The shortcut is
 *           ignored while the user types in a field, where Cmd/Ctrl+B means bold. Given a fold state, `folded` is the
 *           icon strip and `hidden` slides the sidebar away, and the toggle folds an open sidebar to the state it last
 *           folded to; without one, `isCollapsed` and `collapsible` work as before. The pin only records the person's
 *           choice: nothing here folds the sidebar to make room, which is the app's layout (`adaptiveAsidesOf`).
 * Runtime: browser
 * Governing contract: ADR 0305; ADR 0312; WCAG 2.2 SC 2.1.1, 2.1.4 and 2.4.3; owner request 2026-10-29 (STA-1371);
 *          STA-3811 (the owner's rail decision, 2026-12-09).
 */
import { use, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { LayoutBreakpoint } from "#contracts/enums/layout-breakpoint.enum";
import { SidebarFoldState } from "#contracts/enums/sidebar-fold-state.enum";
import { readStored } from "#core/functions/read-stored.function";
import { writeStored } from "#core/functions/write-stored.function";
import { DrawerLayerContext } from "#react/drawer/drawer-layer-context";
import { usePaneWidth } from "#react/hooks/use-pane-width";
import type { SidebarState } from "#react/sidebar/sidebar-state.type";
import type { SidebarStateProps } from "#react/sidebar/sidebar-state-props.type";
import { useBreakpoint } from "#react/use-breakpoint/use-breakpoint";
import { useShortcutActions } from "@stackra/shortcuts/react";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";

/** True when the key event comes from a place the user types in. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** The state of one sidebar, from its props. */
export function useSidebarState(
  {
    layout = "grouped",
    variant = "sidebar",
    collapsible: collapsibleProp = "icon",
    isCollapsed,
    defaultCollapsed = false,
    onCollapsedChange,
    state,
    defaultState,
    onStateChange,
    isMobileOpen,
    defaultMobileOpen = false,
    onMobileOpenChange,
    collapseBelow = false,
    keyboardShortcut = "b",
    isExpandOnHover = false,
    isResizable = false,
    width,
    defaultWidth = 256,
    minWidth = 208,
    maxWidth = 400,
    onWidthChange,
    storageKey,
    density = "normal",
    isPinned,
    defaultPinned = false,
    onPinnedChange,
  }: SidebarStateProps,
  isProvided: boolean,
): SidebarState {
  const panelId = `sidebar-${useId().replaceAll(/[^a-zA-Z0-9]/gu, "")}`;
  const isInDrawer = use(DrawerLayerContext) !== null;
  const { breakpoint } = useBreakpoint();
  const isMobile =
    !isInDrawer &&
    collapseBelow !== false &&
    (breakpoint === undefined ||
      LayoutBreakpoint.indexOf(breakpoint) < LayoutBreakpoint.indexOf(collapseBelow));

  const collapsedKey = storageKey === undefined ? undefined : `${storageKey}:collapsed`;
  const [ownCollapsed, setOwnCollapsed] = useState(() => {
    const stored = readStored(collapsedKey);
    return stored === undefined ? defaultCollapsed : stored === "true";
  });
  // The fold states stand in for the collapsed state and the collapse mode once the app uses them.
  const hasFoldStates = state !== undefined || defaultState !== undefined;
  const stateKey = storageKey === undefined ? undefined : `${storageKey}:state`;
  const [ownFold, setOwnFold] = useState(() => {
    const kept = readStored(stateKey);
    return SidebarFoldState.find((one) => one === kept) ?? defaultState ?? "open";
  });
  const fold = state ?? ownFold;
  // What an open sidebar folds back to: the state it last folded to, `folded` the first time.
  const [lastFold, setLastFold] = useState<Exclude<SidebarFoldState, "open">>(
    fold === "hidden" ? "hidden" : "folded",
  );
  if (fold !== "open" && fold !== lastFold) setLastFold(fold);
  const { width: currentWidth, setWidth } = usePaneWidth({
    width,
    defaultWidth,
    minWidth,
    maxWidth,
    onWidthChange,
    storageKey,
  });
  const pinnedKey = storageKey === undefined ? undefined : `${storageKey}:pinned`;
  const [ownPinned, setOwnPinned] = useState(() => {
    const kept = readStored(pinnedKey);
    return kept === undefined ? defaultPinned : kept === "true";
  });
  const [ownMobileOpen, setOwnMobileOpen] = useState(defaultMobileOpen);
  const [isPeeking, setPeeking] = useState(false);
  const [query, setQuery] = useState("");
  const refocus = useRef(false);

  const collapsible = hasFoldStates ? (fold === "hidden" ? "offcanvas" : "icon") : collapsibleProp;
  const collapsed = hasFoldStates
    ? fold !== "open"
    : collapsibleProp !== "none" && (isCollapsed ?? ownCollapsed);
  const foldState = collapsed ? (collapsible === "offcanvas" ? "hidden" : "folded") : "open";
  const pinned = isPinned ?? ownPinned;
  const mobileOpen = isMobileOpen ?? ownMobileOpen;

  const setPinned = useCallback(
    (next: boolean) => {
      setOwnPinned(next);
      writeStored(pinnedKey, String(next));
      onPinnedChange?.(next);
    },
    [pinnedKey, onPinnedChange],
  );
  const setCollapsed = useCallback(
    (next: boolean) => {
      const nextFold = next ? lastFold : "open";
      // Sliding away makes the panel inert, which drops focus on the body: hand it to a trigger outside instead.
      const slides = hasFoldStates ? nextFold === "hidden" : collapsibleProp === "offcanvas";
      const panel = typeof document === "undefined" ? null : document.getElementById(panelId);
      refocus.current = next && slides && panel?.contains(document.activeElement) === true;
      if (hasFoldStates) {
        setOwnFold(nextFold);
        writeStored(stateKey, nextFold);
        onStateChange?.(nextFold);
      } else {
        setOwnCollapsed(next);
        writeStored(collapsedKey, String(next));
      }
      if (!next) setPeeking(false);
      onCollapsedChange?.(next);
    },
    [
      lastFold,
      hasFoldStates,
      collapsibleProp,
      panelId,
      stateKey,
      onStateChange,
      collapsedKey,
      onCollapsedChange,
    ],
  );
  const setMobileOpen = useCallback(
    (next: boolean) => {
      setOwnMobileOpen(next);
      onMobileOpenChange?.(next);
    },
    [onMobileOpenChange],
  );
  const toggle = useCallback(() => {
    if (isMobile) setMobileOpen(!mobileOpen);
    else if (collapsible !== "none") setCollapsed(!collapsed);
  }, [isMobile, mobileOpen, collapsible, collapsed, setMobileOpen, setCollapsed]);

  useEffect(() => {
    if (!refocus.current || !collapsed) return;
    refocus.current = false;
    const outside = [...document.querySelectorAll<HTMLElement>("[data-sidebar-trigger]")].find(
      (trigger) =>
        trigger.getAttribute("aria-controls") === panelId && !trigger.closest(`#${panelId}`),
    );
    outside?.focus();
  }, [collapsed, panelId]);

  // The toggle key on the shortcut registry (ADR 0508): listed in the cheat sheet, remappable, consumed once.
  const t = useUiText();
  const hasToggleKey = keyboardShortcut !== false && (collapsible !== "none" || isMobile);
  useShortcutActions(
    hasToggleKey
      ? [
          {
            id: "sidebar.toggle",
            label: t(collapsed ? UI_KEYS.ui.sidebar.expand : UI_KEYS.ui.sidebar.collapse),
            shortcut: `mod+${keyboardShortcut.toLowerCase()}`,
            scope: "app",
            // Cmd/Ctrl+B in a field means bold.
            when: () => !isTyping(document.activeElement),
            run: toggle,
          },
        ]
      : [],
  );

  // Without a ShortcutProvider the window listener below still toggles; with one, the registry consumed the key first.
  useEffect(() => {
    if (keyboardShortcut === false || (collapsible === "none" && !isMobile)) return undefined;
    const key = keyboardShortcut.toLowerCase();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key || !(event.metaKey || event.ctrlKey)) return;
      if (event.altKey || event.shiftKey || event.defaultPrevented || isTyping(event.target))
        return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keyboardShortcut, collapsible, isMobile, toggle]);

  const isRail = collapsed && collapsible === "icon" && !isMobile && !isPeeking;
  // A hidden sidebar always peeks from its edge; a folded strip does with `isExpandOnHover`.
  const isPeekable =
    collapsed &&
    !isMobile &&
    (hasFoldStates
      ? fold === "hidden" || (isExpandOnHover && fold === "folded")
      : isExpandOnHover && collapsibleProp === "icon");
  return useMemo<SidebarState>(
    () => ({
      panelId,
      isCollapsed: collapsed,
      foldState,
      layout,
      setCollapsed,
      toggle,
      collapsible,
      variant,
      isMobile,
      isMobileOpen: mobileOpen,
      setMobileOpen,
      isRail,
      isPeeking,
      setPeeking,
      isPeekable,
      isExpandOnHover,
      width: currentWidth,
      setWidth,
      minWidth,
      maxWidth,
      isResizable,
      defaultWidth,
      density,
      isPinned: pinned,
      setPinned,
      query,
      setQuery,
      isProvided,
    }),
    [
      panelId,
      collapsed,
      foldState,
      layout,
      setCollapsed,
      toggle,
      collapsible,
      variant,
      isMobile,
      mobileOpen,
      setMobileOpen,
      isRail,
      isPeeking,
      isPeekable,
      isExpandOnHover,
      currentWidth,
      setWidth,
      minWidth,
      maxWidth,
      isResizable,
      defaultWidth,
      density,
      pinned,
      setPinned,
      query,
      isProvided,
    ],
  );
}
