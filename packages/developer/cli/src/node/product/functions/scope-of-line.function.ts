/**
 * Stackra file contract:
 * Purpose: `scopeOfLine(owner, scope)`, the npm scope one line is checked out from: `@stackra` for a Stackra line
 *          (`stackra/console@0` is `@stackra/stackra-console`), else the product's line scope (`lineScope`).
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0481 (amendment of 2026-12-04: one scope per owner, `stackra/*` is `@stackra`).
 */
import { STACKRA_LINE_OWNER } from "#node/product/constants/stackra-line-owner.constant";

/**
 * The scope of the line owned by `owner`.
 *
 * @param owner - the line's owner (`stackra` in `stackra/console@0`).
 * @param scope - the product's line scope, for any other owner.
 * @example
 * scopeOfLine("stackra", "@figentra"); // "@stackra"
 * scopeOfLine("os", "@figentra"); // "@figentra"
 */
export function scopeOfLine(owner: string, scope: string): string {
  return owner === STACKRA_LINE_OWNER.owner ? STACKRA_LINE_OWNER.scope : scope;
}
