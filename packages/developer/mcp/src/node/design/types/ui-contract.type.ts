/**
 * Stackra file contract:
 * Purpose: `UiContract`, the components contract of the `stackra-ui` skill (`references/components.json`): the
 *          categories, every component the installed `@stackra/ui` exports and the documented parts with no registry
 *          entry.
 * Boundary: type only; only the fields the design tools read are typed.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { UiComponent } from "#node/design/types/ui-component.type";
import type { UiUnregisteredPart } from "#node/design/types/ui-unregistered-part.type";

/** The components contract. */
export type UiContract = {
  /** The contract's metadata: the version it was built against and the categories. */
  readonly meta: {
    /** The `@stackra/ui` version the contract was built against. */
    readonly installedVersion?: string;
    readonly categories: readonly { readonly id: string; readonly title: string }[];
  };
  /** Every registered component. */
  readonly components: readonly UiComponent[];
  /** Parts with an API doc and no registry entry. */
  readonly unregistered?: readonly UiUnregisteredPart[];
};
