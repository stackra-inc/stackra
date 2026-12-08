/**
 * Stackra file contract:
 * Purpose: `asUiComponent(part)`, a documented part with no registry entry in the shape of a component, with an empty
 *          description, no keywords and no category (none are invented), so the listing and search tools treat both
 *          alike and mark the part with `NOT_IN_REGISTRY`.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { UiComponent } from "#node/design/types/ui-component.type";
import type { UiUnregisteredPart } from "#node/design/types/ui-unregistered-part.type";

/**
 * The part as a component.
 *
 * @param part - an `unregistered` entry of the contract.
 * @example
 * asUiComponent(contract.unregistered[0]).category; // ""
 */
export function asUiComponent(part: UiUnregisteredPart): UiComponent {
  return {
    name: part.name,
    title: part.name,
    slug: part.slug,
    category: "",
    description: "",
    keywords: [],
    platforms: part.platforms,
    importLine: part.importLine ?? "",
    importLineNative: part.importLineNative ?? "",
    status: null,
    advanced: false,
    parts: part.parts,
    props: part.props,
  };
}
