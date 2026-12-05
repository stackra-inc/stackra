/**
 * Stackra file contract:
 * Purpose: `planBuildLockfile(input)`, the build folder's lockfile (loop 1 step 10, STA-3273, review H3 and re-review
 *          R-M2): a subset of the workspace's `pnpm-lock.yaml` (version 9) holding one importer, `.`, whose
 *          dependencies are the members' production dependencies at the versions the workspace locked, plus every
 *          package those reach through `dependencies` and `optionalDependencies`, with each package's `resolution`
 *          (its integrity hash). The image's install runs `pnpm install --frozen-lockfile` against it, so every
 *          transitive package is the one the workspace resolved and checked, never a fresh resolution at build time.
 *          It also carries what the frozen install checks the lockfile against:
 *          - the workspace's `overrides`, at the versions the lockfile resolved them to, into the subset and into the
 *            build folder's `pnpm-workspace.yaml`;
 *          - each `patchedDependencies` entry for a package in the subset, into the subset, with the patch's path for
 *            the build folder's `pnpm-workspace.yaml` (the exporter copies the patch file).
 *          `extras` names packages the build folder needs beyond the members' own direct dependencies (the migrator's
 *          Postgres client): each is taken at the version a member resolved it to (a direct dependency, or the one
 *          version in the members' own closure), never the highest version elsewhere in the workspace.
 * Boundary: pure; reads the parsed lockfile document, the members' declared dependencies and the workspace's patch
 *           paths. It refuses, returning no document:
 *           - no lockfile version 9 with the members as importers (`build_lockfile_missing`);
 *           - a member's `package.json` dependencies that differ from its importer entry, by name or by specifier
 *             (`build_lockfile_stale`: the lockfile was not reinstalled after a change);
 *           - a member dependency on a project package (`link:`, `workspace:`), which a build folder does not carry
 *             yet (`build_workspace_package`), or a package with no integrity hash (a git or tarball dependency,
 *             `build_package_unverified`);
 *           - two members locked at two versions of one package (`build_dependency_conflict`);
 *           - a locked package or snapshot the lockfile does not hold (`build_lockfile_incomplete`);
 *           - an extra no member resolved, or resolved at two versions (`build_lockfile_extra_missing`);
 *           - a patched package whose patch file the workspace does not name (`build_patch_missing`).
 *           - a package the members' runtime code imports (`required`: the drivers their wiring binds) that the
 *             production install would leave out (`build_optional_peer_required`).
 *           `catalogs` are dropped: the subset's `package.json` names exact versions. An optional peer a package
 *           declares (`peerDependenciesMeta.<name>.optional`) that is a test or build tool the workspace resolved for
 *           its own tests (`BUILD_DROPPABLE_PEERS`: vitest, vite, @stackra/testing, type packages) is left out of that
 *           package's edges and of the subset unless something else reaches it, so the production install does not
 *           carry a test runner (STA-3273); every other optional peer is kept, since it may be a runtime driver a
 *           package imports lazily (R4-M4), and `droppedPeers` names what was left out. A local tarball package (an
 *           app made from packed tarballs, `resolution.tarball: file:…`) is carried: `tarballs` maps each copy's path
 *           in the build folder (`tarballs/<file>`, or `tarballs/<hash>-<file>` when two share a file name) to its path
 *           from the workspace root, and every reference to it in the subset points at the copy, so the frozen install
 *           checks the same file by its integrity hash.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0091 (amendment of 2026-12-05, the build folder);
 *                     the 2026-12-04 loop 1 plan, step 10.
 */
import { BUILD_DROPPABLE_PEERS } from "#core/constants/build-droppable-peers.constant";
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

/** The package name of a package key (`@scope/name@1.0.0` → `@scope/name`). */
function nameOf(packageKey: string): string {
  return packageKey.slice(0, packageKey.lastIndexOf("@"));
}

/** Text order, for stable output. */
function byText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * The specifier the lockfile's importer records for `declared`: pnpm records an overridden package's override value
 * (a created app's `catalog:stackra` reference shows as its tarball path), and anything else as written, a
 * `catalog:` reference included.
 */
function expectedSpecifier(
  document: Readonly<Record<string, unknown>>,
  name: string,
  declared: string | undefined,
): string | undefined {
  if (declared === undefined) return undefined;
  const override = objectOf(document["overrides"])[name];
  return typeof override === "string" ? override : declared;
}

/**
 * The snapshot key a dependency reaches: `<name>@<version>`, except for an npm alias (`typescript6:
 * npm:typescript@6.0.3`), whose recorded version is the target's own key (`typescript@6.0.3`).
 */
function snapshotKeyOf(name: string, version: string): string {
  return /^(?:@[^/@]+\/)?[^/@:()]+@/.test(version) ? version : `${name}@${version}`;
}

/** The `file:` path of a local tarball package (`file:../tarballs/x.tgz`), from its package entry; undefined if none. */
function tarballOf(entry: unknown): string | undefined {
  const tarball = objectOf(objectOf(entry)["resolution"])["tarball"];
  return typeof tarball === "string" && tarball.startsWith("file:") ? tarball.slice(5) : undefined;
}

/** The last path part. */
function baseOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** A short, stable hex name for `text` (32-bit FNV-1a): tells apart two tarballs that share a file name. */
function shortHash(text: string): string {
  let hash = 0x81_1c_9d_c5;
  for (const char of text) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01_00_01_93) >>> 0;
  return hash.toString(16).padStart(8, "0");
}

/** Whether a production install may leave out the optional peer `name`: a test or build tool only. */
function droppable(name: string): boolean {
  return (
    BUILD_DROPPABLE_PEERS.names.includes(name) ||
    BUILD_DROPPABLE_PEERS.scopes.some((scope) => name.startsWith(scope))
  );
}

/** A map's entries as an object, sorted by key. */
function sorted(entries: Map<string, unknown>): Record<string, unknown> {
  return Object.fromEntries([...entries.entries()].toSorted(([a], [b]) => byText(a, b)));
}

/**
 * The build folder's lockfile for the given members.
 *
 * @param input - the workspace lockfile's main document (parsed), each member's folder and declared production
 *                dependencies, the extra packages the build folder needs, and the workspace's patch paths by key.
 * @example
 * planBuildLockfile({ lockfile, members: [{ root: "services/channels", dependencies: { pg: "8.13.1" } }],
 *   extras: ["pg"] }).dependencies; // { pg: "8.13.1", … }
 */
export function planBuildLockfile(input: {
  readonly lockfile: unknown;
  readonly members: readonly {
    readonly root: string;
    readonly dependencies: Readonly<Record<string, string>>;
  }[];
  readonly extras?: readonly string[];
  readonly patches?: Readonly<Record<string, string>>;
  readonly required?: readonly string[];
}): BuildLockfile {
  const errors: GenError[] = [];
  const document = objectOf(input.lockfile);
  const importers = objectOf(document["importers"]);
  const roots = input.members.map((member) => member.root);
  if (document["lockfileVersion"] !== "9.0" || roots.some((root) => !(root in importers)))
    return {
      dependencies: {},
      patches: {},
      tarballs: {},
      errors: [
        refusal(
          "build_lockfile_missing",
          roots.filter((root) => !(root in importers)).join(", ") || "lockfileVersion",
          "The workspace has no pnpm-lock.yaml (lockfile version 9) with every member as an importer.",
          "Run pnpm install at the repository root, commit pnpm-lock.yaml, then export again.",
        ),
      ],
    };
  const packages = objectOf(document["packages"]);
  const snapshots = objectOf(document["snapshots"]);

  // The direct dependencies: every member's production dependencies at their locked versions (the snapshot key part).
  const direct = new Map<string, { version: string; root: string }>();
  for (const member of input.members) {
    const locked = objectOf(objectOf(importers[member.root])["dependencies"]);
    // Stale: the package.json and the importer must name the same packages with the same specifiers, an
    // overridden package's specifier read as its override.
    for (const name of new Set([...Object.keys(locked), ...Object.keys(member.dependencies)])) {
      const declared = member.dependencies[name];
      const specifier = (locked[name] as Entry | undefined)?.specifier;
      if (expectedSpecifier(document, name, declared) !== specifier)
        errors.push(
          refusal(
            "build_lockfile_stale",
            name,
            `${member.root}/package.json declares ${name}@${declared ?? "(nothing)"}, and the lockfile has ${String(specifier ?? "(nothing)")}.`,
            "Run pnpm install at the repository root so the lockfile matches every package.json, then export again.",
          ),
        );
    }
    for (const [name, raw] of Object.entries(locked)) {
      const version = String((raw as Entry).version ?? "");
      if (version.startsWith("link:") || version.startsWith("workspace:")) {
        errors.push(
          refusal(
            "build_workspace_package",
            name,
            `${member.root} depends on the project package ${name}, which a build folder does not carry yet.`,
            "Keep the code in the member for now; project packages in an image come with the next step.",
          ),
        );
        continue;
      }
      const seen = direct.get(name);
      if (seen === undefined) direct.set(name, { version, root: member.root });
      else if (seen.version !== version)
        errors.push(
          refusal(
            "build_dependency_conflict",
            name,
            `${seen.root} locks ${name}@${seen.version} and ${member.root} locks ${name}@${version}.`,
            "Use one version of the package in every member of the group (a catalog entry), then install again.",
          ),
        );
    }
  }

  // The closure: each snapshot the given keys reach, and its package entry.
  const keptSnapshots = new Map<string, unknown>();
  const keptPackages = new Map<string, unknown>();
  // The optional peers left out of some package's edges; one is dropped only when nothing else reaches it.
  const dropped = new Set<string>();
  const walk = (start: readonly string[]): void => {
    const pending = [...start];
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
      // An optional peer the package declares (`peerDependenciesMeta.<name>.optional`) is the workspace's choice, such
      // as a test runner for a testing entry: the subset leaves the edge out, and keeps the package only when
      // something else reaches it.
      const meta = objectOf(objectOf(packages[packageKey])["peerDependenciesMeta"]);
      // Only a test or build tool is left out (R4-M4): any other optional peer may be a runtime driver.
      const optionalPeer = (name: string): boolean => {
        const left = objectOf(meta[name])["optional"] === true && droppable(name);
        if (left) dropped.add(name);
        return left;
      };
      const snapshot = objectOf(snapshots[key]);
      const kept = Object.fromEntries(
        Object.entries(snapshot).flatMap(([field, value]): [string, unknown][] => {
          if (field !== "dependencies" && field !== "optionalDependencies") return [[field, value]];
          const reached = Object.entries(objectOf(value)).filter(([name]) => !optionalPeer(name));
          for (const [name, version] of reached) pending.push(snapshotKeyOf(name, String(version)));
          return reached.length === 0 ? [] : [[field, Object.fromEntries(reached)]];
        }),
      );
      keptSnapshots.set(key, kept);
      keptPackages.set(packageKey, packages[packageKey]);
    }
  };
  walk([...direct.entries()].map(([name, { version }]) => snapshotKeyOf(name, version)));
  // The peers truly left out: dropped from an edge, and reached by nothing else.
  const kept = new Set([...keptPackages.keys()].map((key) => nameOf(key)));
  const droppedPeers = [...dropped].filter((name) => !kept.has(name)).toSorted(byText);
  // A package the members' runtime code imports (the drivers their wiring binds) must be in the tree.
  for (const name of input.required ?? [])
    if (droppedPeers.includes(name))
      errors.push(
        refusal(
          "build_optional_peer_required",
          name,
          `The runtime code imports ${name}, which only an optional peer of a package declares, and the production install leaves test and build tools out.`,
          `Add ${name} to the dependencies of the member that imports it, install, then export again.`,
        ),
      );

  // Each extra at the version the members resolved it to: a direct dependency, or the one version in their closure.
  for (const name of input.extras ?? []) {
    if (direct.has(name)) continue;
    const versions = [
      ...new Set(
        [...keptSnapshots.keys()]
          .filter((key) => nameOf(packageKeyOf(key)) === name)
          .map((key) => key.slice(name.length + 1)),
      ),
    ];
    if (versions.length !== 1)
      errors.push(
        refusal(
          "build_lockfile_extra_missing",
          name,
          versions.length === 0
            ? `The build folder needs ${name}, which no member resolves.`
            : `The build folder needs ${name}, which the members resolve at ${versions.join(" and ")}.`,
          `Add ${name} at one exact version to the member that owns the database, install, then export again.`,
        ),
      );
    else direct.set(name, { version: versions[0] ?? "", root: "(build folder)" });
  }

  // Every package needs an integrity hash: a git or tarball dependency has none, so the install could not check it.
  for (const [key, entry] of keptPackages) {
    const resolution = objectOf(objectOf(entry)["resolution"]);
    if (typeof resolution["integrity"] !== "string")
      errors.push(
        refusal(
          "build_package_unverified",
          key,
          `${key} has no integrity hash in the lockfile (a git or tarball dependency), so its install cannot be checked.`,
          "Depend on a registry release of the package instead.",
        ),
      );
  }

  // The patches of packages in the subset, with the paths the workspace names for them.
  const patched = objectOf(document["patchedDependencies"]);
  const keptPatches = new Map<string, unknown>();
  const patches: Record<string, string> = {};
  for (const [key, value] of Object.entries(patched)) {
    const applies = [...keptPackages.keys()].some(
      (packageKey) => packageKey === key || nameOf(packageKey) === key,
    );
    if (!applies) continue;
    const path = input.patches?.[key];
    if (path === undefined) {
      errors.push(
        refusal(
          "build_patch_missing",
          key,
          `The lockfile patches ${key}, but the workspace's pnpm-workspace.yaml names no patch file for it.`,
          "Name the patch under patchedDependencies in pnpm-workspace.yaml, install, then export again.",
        ),
      );
      continue;
    }
    keptPatches.set(key, value);
    patches[key] = path;
  }

  const dependencies = Object.fromEntries(
    [...direct.entries()]
      .map(
        ([name, { version }]) =>
          [
            name,
            // A direct npm alias is declared as `npm:<target>@<version>`, as pnpm records its specifier.
            snapshotKeyOf(name, version) === version
              ? `npm:${packageKeyOf(version)}`
              : packageKeyOf(`${name}@${version}`).slice(name.length + 1),
          ] as const,
      )
      .toSorted(([a], [b]) => byText(a, b)),
  );
  if (errors.length > 0) return { dependencies, patches: {}, tarballs: {}, droppedPeers, errors };
  // Local tarball packages (an app made from packed tarballs): each is copied into the build folder's `tarballs/`,
  // and every reference to it (keys, versions, resolutions, overrides) points there, so the frozen install finds
  // the same files and checks their integrity hashes.
  const tarballs: Record<string, string> = {};
  const sources = [
    ...new Set(
      [...keptPackages.values()].flatMap((entry) => {
        const path = tarballOf(entry);
        return path === undefined ? [] : [path];
      }),
    ),
  ];
  // Two tarballs with one file name from different folders each get a name of their own (a hash of the source path), so
  // neither copy overwrites the other.
  for (const path of sources) {
    const base = baseOf(path);
    const shared = sources.filter((other) => baseOf(other) === base).length > 1;
    const unique = shared ? `${shortHash(path)}-${base}` : base;
    tarballs[`tarballs/${unique}`] = path;
  }
  const relocate = <T>(value: T): T => {
    let text = JSON.stringify(value);
    for (const [target, source] of Object.entries(tarballs))
      text = text.replaceAll(`file:${source}`, `file:${target}`);
    // An override that names a tarball by its absolute path on this machine names it in the folder too.
    text = text.replaceAll(/file:\/[^"]*\/([^"/]+\.tgz)/g, "file:tarballs/$1");
    return JSON.parse(text) as T;
  };
  const overrides = relocate(objectOf(document["overrides"]));
  const located = relocate(dependencies);
  // Snapshots an extra reached were walked already: it came from the closure, or is a direct dependency.
  return {
    document: {
      lockfileVersion: "9.0",
      ...(document["settings"] === undefined ? {} : { settings: document["settings"] }),
      ...(Object.keys(overrides).length === 0 ? {} : { overrides }),
      ...(keptPatches.size === 0 ? {} : { patchedDependencies: sorted(keptPatches) }),
      importers: {
        ".": {
          dependencies: Object.fromEntries(
            [...direct.entries()]
              .toSorted(([a], [b]) => byText(a, b))
              .map(([name, { version }]) => [
                name,
                { specifier: located[name], version: relocate(version) },
              ]),
          ),
        },
      },
      packages: relocate(sorted(keptPackages)),
      snapshots: relocate(sorted(keptSnapshots)),
    },
    dependencies: located,
    tarballs,
    droppedPeers,
    ...(Object.keys(overrides).length === 0
      ? {}
      : { overrides: overrides as Readonly<Record<string, string>> }),
    patches,
    errors,
  };
}
