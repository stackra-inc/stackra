/**
 * Stackra file contract:
 * Purpose: `useDrawerWidth(kind, size)`, a side drawer's width, remembered for each kind of drawer (`invoice`,
 *          `guardian`): it opens at the width last set for its kind, or at its size, and a width set by the resize
 *          edge is stored in this browser. Drawers without a kind share their size's memory.
 * Boundary: internal to `react/route-drawer`. Browser storage only (a display preference of this device); storage that
 *           is full or blocked keeps the width for the session. A stored width that no longer fits the window is held
 *           inside it when read.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3051 (the width is remembered for each kind of drawer).
 */
import { useCallback, useState } from "react";

import type { RouteDrawerSize } from "#contracts/enums/route-drawer-size.enum";
import { ROUTE_DRAWER_WIDTHS } from "#core/constants/route-drawer-widths.constant";
import { ROUTE_DRAWER_WIDTHS_KEY } from "#core/constants/route-drawer-widths-key.constant";
import { clampDrawerWidth } from "#core/functions/clamp-drawer-width.function";
import { parseDrawerWidths } from "#core/functions/parse-drawer-widths.function";
import { withDrawerWidth } from "#core/functions/with-drawer-width.function";
import type { DrawerWidthState } from "#react/route-drawer/drawer-width-state.type";

/** The remembered widths, or none when storage cannot be read. */
const readWidths = (): Readonly<Record<string, number>> => {
  try {
    return parseDrawerWidths(
      JSON.parse(window.localStorage.getItem(ROUTE_DRAWER_WIDTHS_KEY) ?? "{}"),
    );
  } catch {
    return {};
  }
};

/** Stores the remembered widths; storage that is full or blocked keeps them for the session only. */
const writeWidths = (widths: Readonly<Record<string, number>>): void => {
  try {
    window.localStorage.setItem(ROUTE_DRAWER_WIDTHS_KEY, JSON.stringify(widths));
  } catch {
    // Full or blocked storage: the width still holds while the page is open.
  }
};

/**
 * The width of a side drawer of `kind` and `size`.
 *
 * @param kind - what the drawer shows (`invoice`); its width is remembered under it.
 * @param size - the size the drawer opens at when nothing is remembered.
 * @returns the width and how to change it.
 * @example
 * const { width, commit } = useDrawerWidth("invoice", "standard");
 */
export function useDrawerWidth(
  kind: string | undefined,
  size: Exclude<RouteDrawerSize, "full">,
): DrawerWidthState {
  const key = kind ?? `size-${size}`;
  const fallback = ROUTE_DRAWER_WIDTHS[size];
  const [stored, setStored] = useState<number | null>(() => readWidths()[key] ?? null);
  // Another kind reads its own memory, adjusted while rendering rather than in an effect.
  const [readKey, setReadKey] = useState(key);
  if (readKey !== key) {
    setReadKey(key);
    setStored(readWidths()[key] ?? null);
  }
  const [dragged, setDragged] = useState<number | null>(null);
  const viewport = typeof window === "undefined" ? ROUTE_DRAWER_WIDTHS.wide : window.innerWidth;
  const follow = useCallback((width: number) => setDragged(width), []);
  const commit = useCallback(
    (width: number) => {
      setDragged(null);
      setStored(width === fallback ? null : width);
      writeWidths(withDrawerWidth(readWidths(), key, width, fallback));
    },
    [key, fallback],
  );
  return {
    width: clampDrawerWidth(dragged ?? stored ?? fallback, viewport),
    fallback,
    isDragging: dragged !== null,
    follow,
    commit,
  };
}
