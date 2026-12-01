/**
 * Stackra file contract:
 * Purpose: `issueLine(body, keys)`, the key on a spec's `**Linear**:` (or `**Issue**:`) line.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { KeyScheme } from "#core/types/key-scheme.type";

/**
 * The lower-cased key, or undefined when the line has none.
 *
 * @param body - spec.md's text, comments stripped.
 * @param keys - the repository's key scheme.
 * @example
 * issueLine("**Linear**: STA-12", keyScheme(undefined)); // "sta-12"
 */
export function issueLine(body: string, keys: KeyScheme): string | undefined {
  return new RegExp(`^\\*\\*(?:Linear|Issue)\\*\\*:\\s*(${keys.pattern})(?![0-9])`, "mi")
    .exec(body)?.[1]
    ?.toLowerCase();
}
