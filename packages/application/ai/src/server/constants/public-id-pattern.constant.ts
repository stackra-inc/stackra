/**
 * Stackra file contract:
 * Purpose: `PUBLIC_ID_PATTERN`, what the assistant's output checks take for a record's public id in text: a short
 *          lowercase prefix, an underscore and at least six letters or digits (`ord_7x9k2m4p`, `usr_1a2b3c`), the shape
 *          of `@stackra/contracts`' `PublicId`.
 * Boundary: data only (a global regular expression; callers reset `lastIndex` or use `replaceAll`). It finds
 *           candidates; whether one is foreign is the check's job (it was not read for the person in this run).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28); the approved kit plan, section 4.3, rule 4 (no foreign ids).
 */

/** A public id in text. */
export const PUBLIC_ID_PATTERN = /\b[a-z][a-z0-9]{1,9}_[0-9a-z]{6,}\b/gi;
