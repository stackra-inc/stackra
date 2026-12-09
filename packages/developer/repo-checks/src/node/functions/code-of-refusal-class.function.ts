/**
 * Stackra file contract:
 * Purpose: `codeOfRefusalClass(className)`, the refusal code of a class name, `snake(class minus "Error")`:
 *          `PaymentUnknownError` gives `payment_unknown`. The same derivation as `refusalCode` in `@stackra/errors`,
 *          repeated here because this package keeps no runtime dependency on the packages it checks.
 * Boundary: pure. A name that is not PascalCase ending in `Error` gives `undefined` (gen refuses such a class).
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20: the code is derived from the class name); ADR 0231; STA-3950.
 */

/** PascalCase with at least one character before the `Error` suffix. */
const REFUSAL_CLASS_NAME = /^[A-Z][A-Za-z0-9]*Error$/;

/**
 * The refusal code of a class name.
 *
 * @param className - the declared class name.
 * @returns the snake_case code, or `undefined` for a name that is not a refusal class name.
 * @example
 * codeOfRefusalClass("NotAMemberError"); // "not_a_member"
 */
export function codeOfRefusalClass(className: string): string | undefined {
  if (!REFUSAL_CLASS_NAME.test(className)) return undefined;
  return className
    .slice(0, -"Error".length)
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replaceAll(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}
