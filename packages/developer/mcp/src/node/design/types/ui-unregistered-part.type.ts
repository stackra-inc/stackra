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
  /** The part's export name. */
  readonly name: string;
  /** The part's docs slug, in kebab case. */
  readonly slug: string;
  /** Always false: the part has no registry entry. */
  readonly registered: false;
  /** The platforms the part ships for. */
  readonly platforms: readonly string[];
  /** The web import line, or null when the part has no web export. */
  readonly importLine: string | null;
  /** The native import line, or null when the part has no native export. */
  readonly importLineNative: string | null;
  /** The part's own compound parts. */
  readonly parts: readonly string[];
  /** The props of the part and its own parts. */
  readonly props: readonly UiProp[];
};
