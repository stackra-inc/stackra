/**
 * Stackra file contract:
 * Purpose: `checkSmallDesign(design)`, FR-27: a small spec's one-page `## Design` keeps the folder tree and the
 *          interfaces, as a plan's component does.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27); ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { designLacks } from "#core/functions/design-lacks.function";

/**
 * What a small spec's design lacks.
 *
 * @param design - the `## Design` section's text.
 * @example
 * checkSmallDesign("prose only"); // two problems
 */
export function checkSmallDesign(design: string): string[] {
  return designLacks(design).map((lack) => `spec.md ## Design: the design has ${lack} (FR-27)`);
}
