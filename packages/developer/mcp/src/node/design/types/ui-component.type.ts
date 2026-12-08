/**
 * Stackra file contract:
 * Purpose: `UiComponent`, one component of the components contract: names, category, description and keywords from
 *          the showcase registry, platforms and import lines from the installed `@stackra/ui`, its parts and props, and,
 *          when no API doc gives props, where the installed package declares it (`typesPointer`).
 * Boundary: type only; the shape `components.json` of the `stackra-ui` skill writes.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { UiProp } from "#node/design/types/ui-prop.type";

/** Where the installed package declares a component that no API doc gives props for. */
type TypesPointer = {
  readonly platform: string;
  readonly file: string;
  readonly line: number;
  readonly declaration: string;
  readonly optionsType: {
    readonly name: string;
    readonly file: string;
    readonly line: number;
  } | null;
};

/** A component in the components contract. */
export type UiComponent = {
  /** The component's export name, such as `Button`. */
  readonly name: string;
  /** The component's title as the docs show it. */
  readonly title: string;
  /** The component's docs slug, in kebab case. */
  readonly slug: string;
  /** The id of the category the component is listed under. */
  readonly category: string;
  /** What the component is for, in one or two sentences. */
  readonly description: string;
  /** Extra words the search matches the component by. */
  readonly keywords?: readonly string[];
  /** The platforms the component ships for, such as web and native. */
  readonly platforms: readonly string[];
  /** The web import line to copy into a file. */
  readonly importLine: string;
  /** The native import line to copy into a file. */
  readonly importLineNative: string;
  /** The component's release mark, such as `new`, or null when it has none. */
  readonly status: string | null;
  /** True when the component is for advanced use and not a first choice. */
  readonly advanced: boolean;
  /** The component's compound parts, such as `Card.Header`. */
  readonly parts: readonly string[];
  /** The props of the component and its parts. */
  readonly props: readonly UiProp[];
  /** Relative to the package folder; set only when no API doc gives the component props. */
  readonly typesPointer?: readonly TypesPointer[];
};
