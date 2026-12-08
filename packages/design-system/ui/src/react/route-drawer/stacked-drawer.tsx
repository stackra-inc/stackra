/**
 * Stackra file contract:
 * Purpose: `StackedDrawer`, a layer over the drawer it is declared in (Invoice, then Customer, then Edit customer): it
 *          registers with that drawer by its `id`, opens with `useDrawerStack().open(id)` once no overlay is moving,
 *          and keeps the half-filled drawer under it as it was. An open layer is in the address (`?layer=`), so a
 *          reload or a shared link rebuilds the stack. The second stacked layer (the third layer of the stack) opens
 *          as a page; a layer deeper than that is refused.
 * Boundary: declared inside a `RouteDrawer`, `StackedDrawer` or `OverlayDrawer`; outside one it renders nothing and
 *           says so in development. The layer under recedes and goes inert while it is open (HeroUI's nested sheet);
 *           Escape, a press outside and Back close the top layer only.
 * Runtime: browser
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051 (at most three layers, `?layer=`).
 */
import { use, useEffect, type ReactElement } from "react";

import { DrawerStackContext } from "#react/route-drawer/drawer-stack-context";
import { OverlayDrawer } from "#react/route-drawer/overlay-drawer";
import type { StackedDrawerProps } from "#react/route-drawer/stacked-drawer.props";

/**
 * A drawer stacked over the drawer around it, opened by id.
 *
 * @example
 * <StackedDrawer id="customer" kind="customer" label="Customer">
 *   <CustomerDrawer />
 * </StackedDrawer>
 */
export function StackedDrawer({ id, ...rest }: StackedDrawerProps): ReactElement | null {
  const stack = use(DrawerStackContext);
  const register = stack?.register;
  useEffect(() => register?.(id), [register, id]);
  useEffect(() => {
    if (stack !== null) return;
    // oxlint-disable-next-line no-console -- reason: a developer error in every build; @stackra/ui has no logger dependency
    console.error(
      `StackedDrawer "${id}" is declared outside a drawer; it has nothing to stack on.`,
    );
  }, [stack, id]);
  if (stack === null) return null;
  return (
    <OverlayDrawer
      {...rest}
      isOpen={stack.isOpen(id)}
      onOpenChange={(isOpen) => {
        if (isOpen) stack.open(id);
        else stack.close(id);
      }}
    />
  );
}
