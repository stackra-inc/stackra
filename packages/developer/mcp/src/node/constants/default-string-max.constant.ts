/**
 * Stackra file contract:
 * Purpose: `DEFAULT_STRING_MAX`, the longest length a generated string field takes when its input names none: the
 *          `@Str({ max })` rule and the `varchar` length of its column.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-3294 question 7.
 */

/** The default longest length of a generated string field. */
export const DEFAULT_STRING_MAX = 255;
