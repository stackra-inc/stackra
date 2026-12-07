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
  readonly name: string;
  readonly values: Readonly<Record<string, string>>;
};
