/**
 * Stackra file contract:
 * Purpose: `upgradeNoteLine(version)`, the release line whose upgrade note covers a version, as its page is named, and
 *          the release that opens it: before 1.0.0 a minor is the breaking slot (`0.37.2` is line `0-37`, opened by
 *          `0.37.0`), from 1.0.0 on a major is (`2.1.0` is line `2`, opened by `2.0.0`). The same rule as repo-checks'
 *          `releaseNotePath`.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5); ADR 0199 (decision 2); STA-145.
 */
import { UPGRADE_VERSION_PATTERN } from "#node/upgrade/constants/upgrade-version-pattern.constant";

/**
 * The line of `version`.
 *
 * @param version - an exact version, such as `0.37.2`.
 * @throws Error when the version is not exact.
 * @example
 * upgradeNoteLine("0.37.2"); // { line: "0-37", version: "0.37.0" }
 * upgradeNoteLine("2.1.0"); // { line: "2", version: "2.0.0" }
 */
export function upgradeNoteLine(version: string): {
  readonly line: string;
  readonly version: string;
} {
  const match = UPGRADE_VERSION_PATTERN.exec(version);
  if (match === null) throw new Error(`not an exact version: ${version}`);
  const [, major = "0", minor = "0"] = match;
  return major === "0"
    ? { line: `0-${minor}`, version: `0.${minor}.0` }
    : { line: major, version: `${major}.0.0` };
}
