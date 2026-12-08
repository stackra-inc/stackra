/**
 * Stackra file contract:
 * Purpose: `DrawerAreaProps`, the props of `DrawerArea`: a `div`'s own, whose children are the main area the drawers
 *          stand over (the page and a bottom dock).
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3811 (drawers over the main area only).
 */
import type { ComponentPropsWithoutRef } from "react";

/** Props of `DrawerArea`: the attributes of a `div`, passed through. */
export type DrawerAreaProps = ComponentPropsWithoutRef<"div">;
