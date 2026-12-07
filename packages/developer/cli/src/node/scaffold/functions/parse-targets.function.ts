/**
 * Stackra file contract:
 * Purpose: `parseTargets(kind, value)`, the build targets of `stackra new app:<kind> <name> --targets web,pwa,desktop`:
 *          the names the kind's `SCAFFOLD_KINDS` entry allows, in its order and without repeats, or the kind's
 *          default when the flag is absent (ADR 0249 decision 1).
 * Boundary: pure. Refuses the flag on a kind that has no targets to choose (a package, a service, a docs site, a
 *           mobile app), an empty list, an unknown target, a target the kind cannot build and a list without a target
 *           the kind requires, each with the names it takes, before anything renders.
 * Runtime: node
 * Governing contract: ADR 0249 (decision 1); ADR 0295 (decision 2); STA-3664.
 */
import { SCAFFOLD_KINDS } from "#node/scaffold/constants/scaffold-kinds.constant";
import { TARGET_RUNTIMES } from "#node/scaffold/constants/target-runtimes.constant";

/**
 * The targets `value` asks `kind` to build, or the kind's default.
 *
 * @param kind - a `SCAFFOLD_KINDS` key (`app:console`).
 * @param value - the `--targets` value: an array or a comma list; undefined for the default.
 * @returns the targets in the kind's order; undefined for a kind without targets and no flag.
 * @throws Error naming the targets the kind takes, or the kinds that take the flag.
 * @example
 * parseTargets("app:console", "desktop,web"); // ["web", "desktop"]
 * parseTargets("app:console", undefined); // ["web"]
 */
export function parseTargets(
  kind: string,
  value: string | readonly string[] | undefined,
): string[] | undefined {
  const targets = SCAFFOLD_KINDS[kind]?.targets;
  if (targets === undefined) {
    if (value === undefined) return undefined;
    const kinds = Object.entries(SCAFFOLD_KINDS)
      .filter(([, spec]) => spec.targets !== undefined)
      .map(([name]) => name);
    throw new Error(`--targets applies to ${kinds.join(" and ")} only, not ${kind}`);
  }
  if (value === undefined) return [...targets.default];
  const words = (typeof value === "string" ? value.split(",") : value)
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word !== "");
  const takes = `${kind} takes ${targets.allowed.join(", ")}`;
  if (words.length === 0) throw new Error(`--targets names no target; ${takes}`);
  const unknown = words.filter((word) => TARGET_RUNTIMES[word] === undefined);
  if (unknown.length > 0)
    throw new Error(`--targets: ${unknown.join(", ")} is not a build target; ${takes}`);
  const unfit = words.filter((word) => !targets.allowed.includes(word));
  if (unfit.length > 0)
    throw new Error(`--targets: ${kind} cannot build ${unfit.join(", ")}; ${takes}`);
  const missing = (targets.required ?? []).filter((target) => !words.includes(target));
  if (missing.length > 0)
    throw new Error(`--targets: ${kind} always builds ${missing.join(", ")}; add it to the list`);
  return targets.allowed.filter((target) => words.includes(target));
}
