/**
 * Stackra file contract:
 * Purpose: `useDrawerStep(total)`, the current step of a stepped drawer and a function that goes to another, kept in
 *          the address as `?step=2` (the first step has no parameter): a reload or a shared link lands on the same
 *          step, and moving between steps replaces the history entry, so Back leaves the drawer.
 * Boundary: reads and writes through the `DrawerUrlProvider`'s adapter; without one the step lives in this hook's state
 *           and has no address. A step outside `0 … total - 1` is held at the nearest end.
 * Runtime: browser
 * Governing contract: ADR 0317 (decision 2, the route is the state); STA-3051 (`?step=N` holds the step, written with
 *          replace).
 */
import { use, useCallback, useState } from "react";

import { ROUTE_DRAWER_PARAMS } from "#core/constants/route-drawer-params.constant";
import { drawerStepValue } from "#core/functions/drawer-step-value.function";
import { parseDrawerStep } from "#core/functions/parse-drawer-step.function";
import { DrawerUrlContext } from "#react/route-drawer/drawer-url-context";

/**
 * The 0-based step of a drawer of `total` steps, and the function that moves to another.
 *
 * @param total - how many steps the drawer has.
 * @returns the step index and the function that goes to a step index.
 * @example
 * const [step, goTo] = useDrawerStep(3);
 * <Button onPress={() => goTo(step + 1)}>Next</Button>
 */
export function useDrawerStep(total: number): readonly [number, (index: number) => void] {
  const url = use(DrawerUrlContext);
  const [own, setOwn] = useState(0);
  const last = Math.max(0, total - 1);
  const index =
    url === null ? Math.min(own, last) : parseDrawerStep(url.get(ROUTE_DRAWER_PARAMS.step), total);
  const goTo = useCallback(
    (next: number) => {
      const step = Math.max(0, Math.min(last, Math.round(next)));
      if (url === null) setOwn(Number.isNaN(step) ? 0 : step);
      else url.replace({ [ROUTE_DRAWER_PARAMS.step]: drawerStepValue(step) });
    },
    [url, last],
  );
  return [index, goTo];
}
