/**
 * Stackra file contract:
 * Purpose: `checkLockstepVersions(config, members)`, the `lockstep-versions` rule (ADR 0013, amendment 2026-12-09,
 *          STA-3930): every published workspace member a `fixed` group of `.changeset/config.json` names
 *          (`["@stackra/*"]`) carries the group's one version, so `stackra upgrade` and the "pin them all at one
 *          version" rule of the upgrade guide hold. A member added at an older version (`@stackra/requirements` at
 *          0.35.0 beside 120 members at 0.36.1) is named with the version to set.
 * Boundary: pure; `configFindings` reads `.changeset/config.json` and the members' package.json. Private members are
 *           left out, as changesets leaves them out of the fixed release (`privatePackages.version: false`), and so
 *           is an `ignore`d one.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 4, amendment 2026-12-09); STA-3930.
 */
import type { ReleaseMember } from "#node/types/release-member.type";

/** A changesets package glob (`@stackra/*`) as a whole-name pattern. */
const globPattern = (glob: string): RegExp =>
  new RegExp(`^${glob.replaceAll(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`);

/**
 * One finding per member of a fixed group whose version differs from the group's; empty when they agree.
 *
 * @param config - the text of `.changeset/config.json`, or undefined when the repository has none.
 * @param members - the workspace members' package.json path, name, version and private flag.
 * @example
 * checkLockstepVersions('{"fixed":[["@stackra/*"]]}', [
 *   { path: "packages/a/b/package.json", name: "@stackra/b", version: "0.36.1", private: false },
 *   { path: "packages/a/c/package.json", name: "@stackra/c", version: "0.35.0", private: false },
 * ]);
 * // ["packages/a/c/package.json: @stackra/c is at 0.35.0, but its fixed group (@stackra/*) is at 0.36.1; …"]
 */
export function checkLockstepVersions(
  config: string | undefined,
  members: readonly ReleaseMember[],
): string[] {
  if (config === undefined) return [];
  let parsed: { fixed?: unknown; ignore?: unknown };
  try {
    parsed = JSON.parse(config) as { fixed?: unknown; ignore?: unknown };
  } catch {
    return [".changeset/config.json: not valid JSON; the lockstep versions cannot be checked"];
  }
  const groups = Array.isArray(parsed.fixed) ? (parsed.fixed as unknown[]) : [];
  const ignored = (Array.isArray(parsed.ignore) ? (parsed.ignore as string[]) : []).map(
    globPattern,
  );
  const findings: string[] = [];
  for (const group of groups) {
    if (!Array.isArray(group)) continue;
    const patterns = (group as string[]).map(globPattern);
    const inGroup = members.filter(
      (m) =>
        !m.private && patterns.some((p) => p.test(m.name)) && !ignored.some((p) => p.test(m.name)),
    );
    // The group's version is the one most members carry; a tie picks the higher, the one a release moves from.
    const counts = new Map<string, number>();
    for (const m of inGroup) counts.set(m.version, (counts.get(m.version) ?? 0) + 1);
    const [version] = [...counts.entries()].toSorted(
      ([a, x], [b, y]) => y - x || b.localeCompare(a, "en", { numeric: true }),
    )[0] ?? [undefined];
    if (version === undefined) continue;
    const label = (group as string[]).join(", ");
    for (const m of inGroup)
      if (m.version !== version)
        findings.push(
          `${m.path}: ${m.name} is at ${m.version}, but its fixed group (${label}) is at ${version}; set "version" to ${version} and regenerate its stackra.manifest.json (.changeset/config.json fixed, ADR 0013)`,
        );
  }
  return findings;
}
