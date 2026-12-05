/**
 * Stackra file contract:
 * Purpose: `deprecatedAlias`, how a component reads a prop that has a deprecated alias (STA-3297): the canonical
 *          value wins, the alias fills in when the canonical one is missing, and a set alias warns once in development.
 * Boundary: a pure read plus the optional development warning; the caller passes whether it is in development.
 * Runtime: isomorphic
 * Governing contract: ADR 0303 decision 7 (one props vocabulary); STA-3297 (aligned prop names with deprecation).
 */
import { warnDeprecatedProp } from "#core/functions/warn-deprecated-prop.function";

/**
 * The value of a prop that has a deprecated alias.
 *
 * @param component - the component's name, for the warning.
 * @param canonical - the canonical prop (`isLoading`): its name and the value passed.
 * @param alias - the deprecated alias (`isPending`): its name and the value passed.
 * @param isDevelopment - true to warn when the alias is set (`process.env.NODE_ENV !== "production"`).
 * @returns the canonical value, else the alias's, else undefined.
 * @example
 * const busy =
 *   deprecatedAlias("ApprovalCard", { name: "isLoading", value: isLoading },
 *     { name: "isPending", value: isPending }, process.env.NODE_ENV !== "production") ?? false;
 */
export function deprecatedAlias<T>(
  component: string,
  canonical: { readonly name: string; readonly value: T | undefined },
  alias: { readonly name: string; readonly value: T | undefined },
  isDevelopment: boolean,
): T | undefined {
  if (alias.value !== undefined && isDevelopment)
    warnDeprecatedProp(component, alias.name, canonical.name);
  return canonical.value ?? alias.value;
}
