/**
 * Stackra file contract:
 * Purpose: `RTL_LANGUAGES`, the languages among the shell's own (`SHELL_MESSAGES`) that are written right to left, so
 *          the shell lays its chrome out from the right for them.
 * Boundary: data only; `messagesOf` reads it. A new right-to-left language is added here and in `SHELL_MESSAGES`.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2); Arabic and RTL rules (layout follows the language's direction).
 */

/** The languages written right to left among those above. */
export const RTL_LANGUAGES: ReadonlySet<string> = new Set(["ar"]);
