/**
 * Stackra file contract:
 * Purpose: `UiUnregisteredPart`, a documented part with an API doc but no showcase registry entry (`unregistered` in
 *          the components contract): it has props and import lines but no description, keywords or category, and the
 *          tools mark it `not in the registry` instead of inventing them.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { UiProp } from "#node/design/types/ui-prop.type";

/** A part with an API doc and no registry entry. */
export type UiUnregisteredPart = {
  readonly name: string;
  readonly slug: string;
  readonly registered: false;
  readonly platforms: readonly string[];
  readonly importLine: string | null;
  readonly importLineNative: string | null;
  readonly parts: readonly string[];
  readonly props: readonly UiProp[];
};
