/**
 * Stackra file contract:
 * Purpose: `UNSAFE_KEYS`, the object keys a walk over an untrusted theme diff drops: `__proto__`, `constructor` and
 *          `prototype`, so a pasted or stored diff can never reach an object's prototype. `mergeTheme` and
 *          `aliasThemeDiff` both skip them.
 * Boundary: data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0320 (the Theme Studio imports pasted files); ADR 0340 (decision 6: stored diffs).
 */

/** The prototype-reaching keys, never followed or written. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
