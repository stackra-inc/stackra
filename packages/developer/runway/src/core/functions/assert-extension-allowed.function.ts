/**
 * Stackra file contract:
 * Purpose: `assertExtensionAllowed(name, allowlist)`, the one check that an extension a database asks for is in its
 *          cluster's allowlist (`name` or `name@version`); answers the pinned version, if any.
 * Boundary: pure; runs before any SQL or playbook (ADR 0544 decision 10). The refusal names the cluster file to change.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 10 and "Enforcement"; proposed, STA-3616); ADR 0160 (decision 2).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";

/**
 * The version `allowlist` pins `name` to, or undefined when it allows any version.
 *
 * @throws RunwayInvalidError when `name` is not in the allowlist.
 * @example
 * assertExtensionAllowed("vector", ["vector@0.8.0", "citext"]); // "0.8.0"
 * assertExtensionAllowed("timescaledb", ["citext"]); // throws
 */
export function assertExtensionAllowed(
  name: string,
  allowlist: readonly string[],
): string | undefined {
  for (const entry of allowlist) {
    const [allowed, version] = entry.split("@");
    if (allowed === name) return version;
  }
  throw new RunwayInvalidError("extensions", [
    {
      path: name,
      message: `${name} is not in the cluster's extensions.allowlist: add it to the cluster file first (ADR 0544 decision 10)`,
    },
  ]);
}
