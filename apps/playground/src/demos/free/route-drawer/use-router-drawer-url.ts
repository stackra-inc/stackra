/**
 * Stackra file contract:
 * Purpose: `useRouterDrawerUrl()`, the `DrawerUrl` adapter over React Router's search parameters, as an app builds it:
 *          it reads a parameter and replaces some (`{ replace: true }`), so a drawer's step and stacked layers live in
 *          the router's own address.
 * Boundary: demo support, one file beside the demos (the demos glob lists `.tsx` files only); a real app keeps the same
 *           few lines next to its router.
 * Runtime: browser
 * Governing contract: ADR 0317 (decision 2, the route is the state); STA-3051 (a router-agnostic binding that takes
 *          read and write functions).
 */
import type { DrawerUrl } from "@stackra/ui/react";
import { useMemo } from "react";
import { useSearchParams } from "react-router";

/** The drawers' address adapter over React Router. */
export function useRouterDrawerUrl(): DrawerUrl {
  const [params, setParams] = useSearchParams();
  return useMemo<DrawerUrl>(
    () => ({
      get: (name) => params.get(name),
      replace: (changes) => {
        void setParams(
          (current) => {
            const next = new URLSearchParams(current);
            for (const [name, value] of Object.entries(changes)) {
              if (value === null) next.delete(name);
              else next.set(name, value);
            }
            return next;
          },
          { replace: true },
        );
      },
    }),
    [params, setParams],
  );
}
