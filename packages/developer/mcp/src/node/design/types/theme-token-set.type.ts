/**
 * Stackra file contract:
 * Purpose: `ThemeTokenSet`, what `parseThemeTokens` reads from a theme stylesheet: the variables, how many declarations
 *          each scope holds, and how many top-level blocks were skipped (media-query, contrast and motion overrides).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { ThemeToken } from "#node/design/types/theme-token.type";

/** The parsed theme. */
export type ThemeTokenSet = {
  readonly tokens: readonly ThemeToken[];
  readonly scopes: Readonly<Record<string, number>>;
  readonly skippedBlocks: number;
};
