/**
 * Stackra file contract:
 * Purpose: `DrawerStackHost`, the stacked layers one drawer hosts: it keeps which `StackedDrawer` declared inside the
 *          drawer is open, opens one only once no overlay is animating (`OVERLAY_GATE`), and keeps the open ones in the
 *          address: the layer opened from the drawer at depth `d` is slot `d - 1` of `?layer=`, written with replace.
 *          A layer the address names opens when it registers, so a reload or a shared link rebuilds the stack.
 * Boundary: internal to `react/route-drawer`; `OverlayDrawer` renders it around its content. Without a
 *           `DrawerUrlProvider` the layers live in this state alone and have no address.
 * Runtime: browser
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051 (`?layer=` holds the layer, written
 *          with replace; the transition gate).
 */
import {
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { OVERLAY_GATE } from "#core/constants/overlay-gate.constant";
import { ROUTE_DRAWER_PARAMS } from "#core/constants/route-drawer-params.constant";
import { drawerLayersValue } from "#core/functions/drawer-layers-value.function";
import { parseDrawerLayers } from "#core/functions/parse-drawer-layers.function";
import { withDrawerLayer } from "#core/functions/with-drawer-layer.function";
import { DrawerStackContext } from "#react/route-drawer/drawer-stack-context";
import type { DrawerStack } from "#react/route-drawer/drawer-stack.type";
import { DrawerUrlContext } from "#react/route-drawer/drawer-url-context";
import type { DrawerUrl } from "#react/route-drawer/drawer-url.type";

/** The open stacked layers the address names. */
const layersOf = (url: DrawerUrl | null): readonly string[] =>
  parseDrawerLayers(url?.get(ROUTE_DRAWER_PARAMS.layer) ?? null);

/** Writes the open stacked layers into the address, when the app gave one. */
const writeLayers = (url: DrawerUrl | null, layers: readonly string[]): void =>
  url?.replace({ [ROUTE_DRAWER_PARAMS.layer]: drawerLayersValue(layers) });

/** Hosts the stacked layers of the drawer at `depth`. */
export function DrawerStackHost({
  depth,
  children,
}: {
  readonly depth: number;
  readonly children?: ReactNode;
}): ReactElement {
  const url = use(DrawerUrlContext);
  // Read when a layer opens or closes, after the gate opens, so a callback never writes an address older than the page's.
  const latest = useRef(url);
  useEffect(() => {
    latest.current = url;
  });
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const slot = depth - 1;
  const [opened, setOpened] = useState<Readonly<Record<string, boolean>>>({});

  const mark = useCallback((id: string, isOpen: boolean) => {
    setOpened((state) => (state[id] === isOpen ? state : { ...state, [id]: isOpen }));
  }, []);

  const open = useCallback(
    (id: string) => {
      void OVERLAY_GATE.whenIdle().then(() => {
        if (!isMounted.current) return;
        mark(id, true);
        const layers = layersOf(latest.current);
        if (layers[slot] !== id) writeLayers(latest.current, withDrawerLayer(layers, slot, id));
      });
    },
    [mark, slot],
  );

  const close = useCallback(
    (id: string) => {
      mark(id, false);
      const layers = layersOf(latest.current);
      if (layers[slot] === id) writeLayers(latest.current, withDrawerLayer(layers, slot, null));
    },
    [mark, slot],
  );

  const register = useCallback(
    (id: string) => {
      setOpened((state) => (id in state ? state : { ...state, [id]: false }));
      // The address names this layer: a reload or a shared link opens it again.
      if (layersOf(latest.current)[slot] === id) open(id);
      return () =>
        setOpened((state) =>
          id in state
            ? Object.fromEntries(Object.entries(state).filter(([key]) => key !== id))
            : state,
        );
    },
    [open, slot],
  );

  const stack = useMemo<DrawerStack>(
    () => ({ depth, open, close, isOpen: (id) => opened[id] === true, register }),
    [depth, open, close, opened, register],
  );
  return <DrawerStackContext value={stack}>{children}</DrawerStackContext>;
}
