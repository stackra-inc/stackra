/**
 * Stackra file contract:
 * Purpose: `linkedNativeModules(dependencies, excluded)`, the native modules an app's binary links: its own
 *          dependencies plus the modules those bring in (`BUNDLED_NATIVE_MODULES`: `expo` brings `expo-file-system`),
 *          less the ones the disabled capability flags leave out of autolinking. `checkPurposeStrings` needs this list
 *          and not the bare dependencies: a template that never names `expo-file-system` still links it through `expo`,
 *          and Apple refuses that binary without the photo library purpose string (ITMS-90683, STA-3692).
 * Boundary: pure. The exclusion is applied last, because Expo autolinking's `exclude` leaves a module out of the
 *           binary whether the app or another package depends on it.
 * Runtime: node
 * Governing contract: ADR 0439 (capabilities removed at build time); STA-3692.
 */
import { BUNDLED_NATIVE_MODULES } from "#node/constants/bundled-native-modules.constant";

/**
 * The native modules the binary links.
 *
 * @param dependencies - the template's `dependencies` names.
 * @param excluded - the modules the disabled capability flags leave out of autolinking.
 * @returns each linked module once, sorted by name.
 * @example
 * linkedNativeModules(["expo", "expo-camera"], ["expo-camera"]);
 * // ["expo", "expo-file-system"]
 */
export function linkedNativeModules(
  dependencies: readonly string[],
  excluded: readonly string[],
): string[] {
  const linked = new Set(dependencies);
  // One level is enough: a bundled module's own bundled modules would need a row of their own here.
  for (const dependency of dependencies)
    for (const bundled of BUNDLED_NATIVE_MODULES[dependency] ?? []) linked.add(bundled);
  return [...linked].filter((name) => !excluded.includes(name)).toSorted();
}
