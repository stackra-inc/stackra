/**
 * Stackra file contract:
 * Purpose: `useDrawerStack()`, the stacked layers of the drawer the caller sits in: `open("guardian")` opens the
 *          `StackedDrawer` with that id declared inside the drawer, over it.
 * Boundary: reads the context; throws a developer error outside a drawer, where there is nothing to stack on.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051.
 */
import { use } from "react";

import { DrawerStackContext } from "#react/route-drawer/drawer-stack-context";
import type { DrawerStack } from "#react/route-drawer/drawer-stack.type";

// Developer text, read in the console only, so it stays English (ADR 0080 translates what users see).
const OUTSIDE =
  "useDrawerStack must be called inside a RouteDrawer, StackedDrawer or OverlayDrawer.";

/**
 * The stacked layers of the drawer around the caller.
 *
 * @example
 * const stack = useDrawerStack();
 * <Button onPress={() => stack.open("guardian")}>Add a guardian</Button>
 */
export function useDrawerStack(): DrawerStack {
  const stack = use(DrawerStackContext);
  if (stack === null) throw new Error(OUTSIDE);
  return stack;
}
