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
  /** Every theme variable with its value per scope. */
  readonly tokens: readonly ThemeToken[];
  /** How many declarations each scope (such as `root` or `dark`) holds. */
  readonly scopes: Readonly<Record<string, number>>;
  /** How many top-level blocks were skipped because they name no scope (media, contrast and motion overrides). */
  readonly skippedBlocks: number;
};
