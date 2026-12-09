/**
 * Stackra file contract:
 * Purpose: `installClosure(root, name)`, the production install closure of the workspace package `name` (STA-3917):
 *          its `dependencies`, `optionalDependencies` and required `peerDependencies` (pnpm installs those too),
 *          followed through every workspace package's manifest and, for external packages, through the snapshots of
 *          `pnpm-lock.yaml`. The CLI's install guard counts it against `CLI_INSTALL_BUDGET`.
 * Boundary: reads `pnpm-workspace.yaml`'s member folders (through the manifests under `packages/`), each member's
 *           `package.json` and `<root>/pnpm-lock.yaml`; writes nothing. Optional peers are not followed. Every
 *           platform's optional binaries count, so the number does not depend on the machine. A dependency the
 *           lockfile does not resolve throws, because the count would be wrong.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the CLI; amendment of 2026-12-09: the slim CLI); STA-3917.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { parseAllDocuments } from "yaml";

import type { InstallClosure } from "#node/install-closure/types/install-closure.type";

/** The parts of a member's `package.json` the closure reads. */
interface Manifest {
  readonly name?: string;
  readonly dependencies?: Record<string, string>;
  readonly optionalDependencies?: Record<string, string>;
  readonly peerDependencies?: Record<string, string>;
  readonly peerDependenciesMeta?: Record<string, { readonly optional?: boolean }>;
  readonly stackra?: { readonly category?: string };
}

/** One resolved dependency of a lockfile importer. */
interface ImporterEntry {
  readonly version: string;
}

/** The parts of the lockfile the closure reads. */
interface Lockfile {
  readonly importers?: Record<string, Record<string, Record<string, ImporterEntry> | undefined>>;
  readonly snapshots?: Record<
    string,
    {
      readonly dependencies?: Record<string, string>;
      readonly optionalDependencies?: Record<string, string>;
    } | null
  >;
}

/** Every `package.json` under `dir` (members only: `node_modules`, `dist` and fixtures are skipped). */
function manifests(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return entry.name === "package.json" ? [join(dir, entry.name)] : [];
    if (["node_modules", "dist", "src", "__tests__", "coverage"].includes(entry.name)) return [];
    return manifests(join(dir, entry.name));
  });
}

/** The snapshot key a dependency resolves to: `name@version`, or the version itself for an alias (`typescript@6.0.3`). */
function snapshotKey(name: string, version: string): string {
  const bare = version.split("(")[0] ?? version;
  return bare.lastIndexOf("@") > 0 ? version : `${name}@${version}`;
}

/**
 * The production install closure of `name`.
 *
 * @param root - the workspace root (holds `pnpm-lock.yaml` and `packages/`).
 * @param name - the workspace package to start from (`@stackra/cli`).
 * @throws Error when `name` is not a workspace package or a dependency is missing from the lockfile.
 * @example
 * const closure = installClosure(repoRoot, "@stackra/cli");
 * closure.total; // 244
 */
export function installClosure(root: string, name: string): InstallClosure {
  const documents = parseAllDocuments(readFileSync(join(root, "pnpm-lock.yaml"), "utf8"));
  // The lockfile carries the package manager's own environment document first; the workspace's is the one with
  // the members' importers.
  const lock = (Array.isArray(documents) ? documents : [documents])
    .map((document) => document.toJS({ maxAliasCount: -1 }) as Lockfile)
    .find((document) => Object.keys(document.importers ?? {}).some((key) => key !== "."));
  if (lock === undefined) throw new Error(`${root}/pnpm-lock.yaml has no workspace importers`);
  // A member is a folder the lockfile installs; a template's or fixture's package.json under it is not one.
  const members = new Map<string, { readonly folder: string; readonly manifest: Manifest }>();
  for (const file of manifests(join(root, "packages"))) {
    const folder = relative(root, join(file, ".."));
    const manifest = JSON.parse(readFileSync(file, "utf8")) as Manifest;
    if (manifest.name !== undefined && lock.importers?.[folder] !== undefined)
      members.set(manifest.name, { folder, manifest });
  }

  const workspace = new Map<string, string | undefined>();
  const external = new Set<string>();

  const visitExternal = (key: string): void => {
    if (external.has(key)) return;
    external.add(key);
    const snapshot = lock.snapshots?.[key];
    for (const [dependency, version] of Object.entries({
      ...snapshot?.dependencies,
      ...snapshot?.optionalDependencies,
    }))
      visitExternal(snapshotKey(dependency, version));
  };

  const visitMember = (member: string): void => {
    if (workspace.has(member)) return;
    const found = members.get(member);
    if (found === undefined) throw new Error(`${member} is not a workspace package`);
    const { folder, manifest } = found;
    workspace.set(member, manifest.stackra?.category);
    const importer = lock.importers?.[folder] ?? {};
    const resolved = (dependency: string): string => {
      for (const section of ["dependencies", "optionalDependencies", "devDependencies"]) {
        const entry = importer[section]?.[dependency];
        if (entry !== undefined) return entry.version;
      }
      throw new Error(`pnpm-lock.yaml does not resolve ${dependency} for ${member}`);
    };
    const required = Object.keys(manifest.peerDependencies ?? {}).filter(
      (peer) => manifest.peerDependenciesMeta?.[peer]?.optional !== true,
    );
    const wanted = [
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.optionalDependencies ?? {}),
      ...required,
    ];
    for (const dependency of wanted) {
      if (members.has(dependency)) visitMember(dependency);
      else visitExternal(snapshotKey(dependency, resolved(dependency)));
    }
  };

  visitMember(name);
  return { workspace, external, total: workspace.size + external.size };
}
