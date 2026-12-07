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
  readonly name: string;
  readonly title: string;
  readonly slug: string;
  readonly category: string;
  readonly description: string;
  readonly keywords?: readonly string[];
  readonly platforms: readonly string[];
  readonly importLine: string;
  readonly importLineNative: string;
  readonly status: string | null;
  readonly advanced: boolean;
  readonly parts: readonly string[];
  readonly props: readonly UiProp[];
  /** Relative to the package folder; set only when no API doc gives the component props. */
  readonly typesPointer?: readonly TypesPointer[];
};
