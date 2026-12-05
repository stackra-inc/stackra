/**
 * Stackra file contract:
 * Purpose: `planBuildLockfile(lockfile, memberRoots, extras)`, the build folder's lockfile (loop 1 step 10, STA-3273,
 *          review H3): a subset of the workspace's `pnpm-lock.yaml` (version 9) holding one importer, `.`, whose
 *          dependencies are the members' production dependencies at the versions the workspace locked, plus every
 *          package those reach through `dependencies` and `optionalDependencies`, with each package's `resolution`
 *          (its integrity hash). The image's install runs `pnpm install --frozen-lockfile` against it, so every
 *          transitive package is the one the workspace resolved and checked, never a fresh resolution at build time.
 *          `extras` names packages the build folder needs beyond the members' own (the migrator's Postgres client):
 *          each must already be in the lockfile, and its highest locked version is used.
 * Boundary: pure; reads the parsed lockfile document. It refuses, returning no document: no lockfile version 9 with
 *           the members as importers (`build_lockfile_missing`), a member dependency on a project package (`link:`,
 *           `workspace:`), which a build folder does not carry yet (`build_workspace_package`), two members locked
 *           at two versions of one package (`build_dependency_conflict`), a locked package or snapshot the lockfile
 *           does not hold (`build_lockfile_incomplete`), and an extra the lockfile never resolved
 *           (`build_lockfile_extra_missing`). The `settings` block is kept; `overrides` and `catalogs` are dropped,
 *           since the subset already holds their resolution and its `package.json` names exact versions.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0091 (amendment of 2026-12-05, the build folder);
 *                     the 2026-12-04 loop 1 plan, step 10.
 */
import type { BuildLockfile } from "#core/types/build-lockfile.type";
import type { GenError } from "#core/types/gen-error.type";

/** One importer's dependency entry: `{ specifier, version }`. */
type Entry = { readonly specifier?: unknown; readonly version?: unknown };

/** A loose object, or an empty one. */
function objectOf(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** A refusal about the lockfile. */
function refusal(code: string, subject: string, message: string, fix: string): GenError {
  return { code, file: "pnpm-lock.yaml", line: 0, column: 0, subject, message, fix };
}

/** The package key of a snapshot key: the peer suffix `(…)` removed (`pg-pool@3.14.0(pg@8.23.1)` → `pg-pool@3.14.0`). */
function packageKeyOf(snapshotKey: string): string {
  const open = snapshotKey.indexOf("(");
  return open === -1 ? snapshotKey : snapshotKey.slice(0, open);
}

/** The numeric parts of a version, for ordering (`8.23.1` → [8, 23, 1]). */
function partsOf(version: string): number[] {
  return (/^(\d+)\.(\d+)\.(\d+)/.exec(version)?.slice(1) ?? ["0", "0", "0"]).map(Number);
}

/** Version order, lowest first, by the numeric `x.y.z` parts. */
function byVersion(a: string, b: string): number {
  const [x, y] = [partsOf(a), partsOf(b)];
  for (const [index, part] of x.entries()) {
    const other = y[index] ?? 0;
    if (part !== other) return part - other;
  }
  return 0;
}

/** Text order, for stable output. */
function byText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** A map's entries as an object, sorted by key. */
function sorted(entries: Map<string, unknown>): Record<string, unknown> {
  return Object.fromEntries([...entries.entries()].toSorted(([a], [b]) => byText(a, b)));
}

/**
 * The build folder's lockfile for the given members.
 *
 * @param lockfile - the workspace lockfile's main document, parsed (the one whose `importers` name the members).
 * @param memberRoots - the members' folders, relative to the repository root (`services/catalogue`).
 * @param extras - packages the build folder needs beyond the members' own, by name (`["pg"]`).
 * @example
 * planBuildLockfile(parse(text), ["services/catalogue", "services/channels"], ["pg"]).dependencies;
 * // { "encore.dev": "1.58.10", kleur: "4.1.5", ms: "2.1.3", pg: "8.13.1" }
 */
export function planBuildLockfile(
  lockfile: unknown,
  memberRoots: readonly string[],
  extras: readonly string[] = [],
): BuildLockfile {
  const errors: GenError[] = [];
  const document = objectOf(lockfile);
  const importers = objectOf(document["importers"]);
  if (document["lockfileVersion"] !== "9.0" || memberRoots.some((root) => !(root in importers)))
    return {
      dependencies: {},
      errors: [
        refusal(
          "build_lockfile_missing",
          memberRoots.filter((root) => !(root in importers)).join(", ") || "lockfileVersion",
          "The workspace has no pnpm-lock.yaml (lockfile version 9) with every member as an importer.",
          "Run pnpm install at the repository root, commit pnpm-lock.yaml, then export again.",
        ),
      ],
    };
  const packages = objectOf(document["packages"]);
  const snapshots = objectOf(document["snapshots"]);

  // The direct dependencies: every member's production dependencies at their locked versions (the snapshot key part).
  const direct = new Map<string, { version: string; root: string }>();
  for (const root of memberRoots)
    for (const [name, raw] of Object.entries(objectOf(objectOf(importers[root])["dependencies"]))) {
      const version = String((raw as Entry).version ?? "");
      if (version.startsWith("link:") || version.startsWith("workspace:")) {
        errors.push(
          refusal(
            "build_workspace_package",
            name,
            `${root} depends on the project package ${name}, which a build folder does not carry yet.`,
            "Keep the code in the member for now; project packages in an image come with the next step.",
          ),
        );
        continue;
      }
      const seen = direct.get(name);
      if (seen === undefined) direct.set(name, { version, root });
      else if (seen.version !== version)
        errors.push(
          refusal(
            "build_dependency_conflict",
            name,
            `${seen.root} locks ${name}@${seen.version} and ${root} locks ${name}@${version}.`,
            "Use one version of the package in every member of the group (a catalog entry), then install again.",
          ),
        );
    }
  for (const name of extras) {
    if (direct.has(name)) continue;
    const versions = Object.keys(snapshots)
      .filter((key) => key.startsWith(`${name}@`) && !key.includes("("))
      .map((key) => key.slice(name.length + 1))
      .toSorted(byVersion);
    const highest = versions.at(-1);
    if (highest === undefined)
      errors.push(
        refusal(
          "build_lockfile_extra_missing",
          name,
          `The build folder needs ${name}, which the workspace lockfile never resolved.`,
          `Add ${name} to the member that owns the database, install, then export again.`,
        ),
      );
    else direct.set(name, { version: highest, root: "(build folder)" });
  }

  // The closure: each snapshot the direct dependencies reach, and its package entry.
  const keptSnapshots = new Map<string, unknown>();
  const keptPackages = new Map<string, unknown>();
  const pending = [...direct.entries()].map(([name, { version }]) => `${name}@${version}`);
  while (pending.length > 0) {
    const key = pending.pop() ?? "";
    if (keptSnapshots.has(key)) continue;
    const packageKey = packageKeyOf(key);
    if (!(key in snapshots) || !(packageKey in packages)) {
      errors.push(
        refusal(
          "build_lockfile_incomplete",
          key,
          `The workspace lockfile has no ${key in snapshots ? "package" : "snapshot"} entry for ${key}.`,
          "Run pnpm install at the repository root so the lockfile is complete, then export again.",
        ),
      );
      keptSnapshots.set(key, {});
      continue;
    }
    const snapshot = objectOf(snapshots[key]);
    keptSnapshots.set(key, snapshot);
    keptPackages.set(packageKey, packages[packageKey]);
    for (const field of ["dependencies", "optionalDependencies"])
      for (const [name, version] of Object.entries(objectOf(snapshot[field])))
        pending.push(`${name}@${String(version)}`);
  }

  const dependencies = Object.fromEntries(
    [...direct.entries()]
      .map(
        ([name, { version }]) =>
          [name, packageKeyOf(`${name}@${version}`).slice(name.length + 1)] as const,
      )
      .toSorted(([a], [b]) => byText(a, b)),
  );
  if (errors.length > 0) return { dependencies, errors };
  return {
    document: {
      lockfileVersion: "9.0",
      ...(document["settings"] === undefined ? {} : { settings: document["settings"] }),
      importers: {
        ".": {
          dependencies: Object.fromEntries(
            [...direct.entries()]
              .toSorted(([a], [b]) => byText(a, b))
              .map(([name, { version }]) => [name, { specifier: dependencies[name], version }]),
          ),
        },
      },
      packages: sorted(keptPackages),
      snapshots: sorted(keptSnapshots),
    },
    dependencies,
    errors,
  };
}
