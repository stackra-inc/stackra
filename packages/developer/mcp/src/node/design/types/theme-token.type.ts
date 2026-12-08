/**
 * Stackra file contract:
 * Purpose: `ThemeToken`, one custom property of the Stackra web theme: its name and its value in each scope it is
 *          declared in (`root`, `theme`, `light`, `dark`, `material:<name>`, `family:<name>`).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** A theme variable. */
export type ThemeToken = {
  /** The CSS variable name, with its leading dashes. */
  readonly name: string;
  /** The variable's value in each scope that declares it, keyed by scope. */
  readonly values: Readonly<Record<string, string>>;
};
