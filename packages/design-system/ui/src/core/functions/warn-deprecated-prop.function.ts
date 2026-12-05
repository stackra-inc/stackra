/**
 * Stackra file contract:
 * Purpose: `warnDeprecatedProp`, the development warning for a prop name kept only as a deprecated alias (STA-3297):
 *          it names the component, the old name and the one to use, and the release that removes the old name.
 * Boundary: writes one `console.warn` per component and name; the caller decides whether it runs (development only),
 *           as with `warnUnknownIcon`, because the web and native runtimes tell development apart differently.
 * Runtime: isomorphic
 * Governing contract: ADR 0303 decision 7 (one props vocabulary); STA-3297 (aligned prop names with deprecation).
 */
import { DEPRECATED_PROPS_REMOVED_IN } from "#core/constants/deprecated-props-removed-in.constant";

/** The component and name pairs already warned about, so a re-render or a list does not flood the console. */
const WARNED = new Set<string>();

/**
 * Warns once per component and name that `alias` is deprecated in favour of `canonical`.
 *
 * @param component - the component's name, such as "ApprovalCard".
 * @param alias - the deprecated prop name, such as "isPending".
 * @param canonical - the name to use instead, such as "isLoading".
 * @example
 * if (process.env.NODE_ENV !== "production" && isPending !== undefined)
 *   warnDeprecatedProp("ApprovalCard", "isPending", "isLoading");
 */
export function warnDeprecatedProp(component: string, alias: string, canonical: string): void {
  const key = `${component}.${alias}`;
  if (WARNED.has(key)) return;
  WARNED.add(key);
  // oxlint-disable-next-line no-console -- reason: a developer warning; @stackra/ui has no logger dependency
  console.warn(
    `@stackra/ui: ${component}'s \`${alias}\` is deprecated; use \`${canonical}\`. ` +
      `The old name is removed in ${DEPRECATED_PROPS_REMOVED_IN}.`,
  );
}
