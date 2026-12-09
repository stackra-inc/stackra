/**
 * Stackra file contract:
 * Purpose: `workerDriverClosure(input)`, the Workers driver closure report (ADR 0542 amendment of 2026-12-09, STA-3921):
 *          for every driver class a member's committed `stackra.manifest.json` lists for its own package, the class's
 *          source file, the runtimes it runs on, whether gen's Workers wiring may load it, and every module its static
 *          import closure inside the workspace reaches that a Worker must not load: a `node:` module outside
 *          `WORKER_NODE_BUILTINS` (a bare built-in such as `fs` counts as `node:fs`) or a package of
 *          `WORKER_NODE_ONLY_PACKAGES`, each with the shortest chain of files from the driver.
 * Boundary: pure over `input` (the file list, a reader and the workspace members); parses each file once. The walk
 *           follows relative imports, a member's own `#...` imports (its package.json `imports`) and `@stackra/*`
 *           workspace packages (their `exports`, the `@stackra/source` condition first), so a Node-only import in a
 *           shared helper or another package is found. Packages outside the workspace are leaves: only their names
 *           are judged. Type-only declarations are not edges (`runtimeImportsOf`). A specifier that resolves to no
 *           file (a gitignored `#stackra/*` gen output) is skipped. Which drivers a Worker may load is gen's
 *           `isWorkerLoadable` rule, restated in `workerLoadable` below because this package does not depend on gen;
 *           change both together.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 5; amendment of 2026-12-07; amendment of 2026-12-09); `DriverOptions.runtimes`
 *                     (@stackra/container); STA-3921.
 */
import { builtinModules } from "node:module";
import { posix } from "node:path";

import { WORKER_NODE_BUILTINS } from "#node/constants/worker-node-builtins.constant";
import { WORKER_NODE_ONLY_PACKAGES } from "#node/constants/worker-node-only-packages.constant";
import { runtimeImportsOf } from "#node/functions/runtime-imports-of.function";
import type { WorkerClosureViolation } from "#node/types/worker-closure-violation.type";
import type { WorkerDriverClosureInput } from "#node/types/worker-driver-closure-input.type";
import type { WorkerDriverClosureRow } from "#node/types/worker-driver-closure-row.type";

/** A package.json's `imports` or `exports` value, as far as the walk reads it. */
type ModuleMap = Record<string, unknown> | string | undefined;

/** The parts of a member's package.json the walk reads. */
type PackageJson = {
  readonly name?: string;
  readonly imports?: ModuleMap;
  readonly exports?: ModuleMap;
};

/** One driver entry of a manifest's `drivers` list, as far as the report reads it. */
type ManifestDriver = {
  readonly port?: string;
  readonly key?: string;
  readonly classes?: Record<
    string,
    { readonly class?: string; readonly from?: string; readonly runtimes?: unknown }
  >;
};

/** The conditions of an `exports` or `imports` object, in the order the walk prefers them (source first). */
const CONDITIONS = ["@stackra/source", "import", "default", "node", "require"] as const;

/** The extensions and index files a specifier without one may name, as `moduleResolution: bundler` probes them. */
const PROBES = ["", ".ts", ".tsx", ".mts", "/index.ts", "/index.tsx", "/index.mts"] as const;

/** A file the walk parses. */
const SOURCE = /\.(?:ts|tsx|mts)$/;

/** A member's own import roots that are its core code (the `.` entry), as gen's `isWorkerLoadable` reads them. */
const OWN_CORE: ReadonlySet<string> = new Set([
  "core",
  "contracts",
  "config",
  "modules",
  "src",
  "stackra",
]);

/** The entry `from` names: `.` for a package root or a member's core code, else the entry's first segment. */
function entryOf(from: string): string {
  if (from.startsWith("#")) {
    const root = from.slice(1).split("/")[0] ?? "";
    return OWN_CORE.has(root) ? "." : root;
  }
  const parts = from.split("/");
  const entry = from.startsWith("@") ? parts[2] : parts[1];
  return entry === undefined || entry === "" ? "." : entry;
}

/** gen's `isWorkerLoadable`: `.`, `contracts` and `worker` always; `node` and `server` only when they list `worker`. */
function workerLoadable(entry: string, runtimes: readonly string[] | undefined): boolean {
  if (entry === "." || entry === "contracts" || entry === "worker") return true;
  if (entry === "node" || entry === "server") return runtimes?.includes("worker") === true;
  return false;
}

/** The server runtimes an entry's driver runs on when it declares none. */
function defaultRuntimes(entry: string): readonly string[] {
  if (entry === "." || entry === "contracts") return ["node", "worker"];
  return entry === "worker" ? ["worker"] : ["node"];
}

/** The package name of a bare specifier (`@scope/name` or `name`). */
function packageOf(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier);
}

/** The first path a map value names: a string, the first string of a list, or the preferred condition's value. */
function targetsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(targetsOf);
  if (typeof value !== "object" || value === null) return [];
  const record = value as Record<string, unknown>;
  for (const condition of CONDITIONS)
    if (Object.hasOwn(record, condition)) {
      const found = targetsOf(record[condition]);
      if (found.length > 0) return found;
    }
  return [];
}

/** The targets `map` gives `key`: an exact key, else the first `*` pattern that matches, with `*` filled in. */
function lookup(map: ModuleMap, key: string): string[] {
  if (map === undefined) return [];
  if (typeof map === "string") return key === "." ? [map] : [];
  if (Object.hasOwn(map, key)) return targetsOf(map[key]);
  for (const [pattern, value] of Object.entries(map)) {
    const star = pattern.indexOf("*");
    if (star < 0) continue;
    const head = pattern.slice(0, star);
    const tail = pattern.slice(star + 1);
    if (key.length < head.length + tail.length || !key.startsWith(head) || !key.endsWith(tail))
      continue;
    const middle = key.slice(head.length, key.length - tail.length);
    return targetsOf(value).map((target) => target.replaceAll("*", middle));
  }
  return [];
}

/**
 * The refused module `specifier` names, normalised (`fs` → `node:fs`), or `undefined` when a Worker may load it.
 *
 * @param specifier - a bare or `node:` specifier.
 */
function refused(specifier: string): string | undefined {
  const node = specifier.startsWith("node:")
    ? specifier
    : builtinModules.includes(specifier)
      ? `node:${specifier}`
      : undefined;
  if (node !== undefined) return WORKER_NODE_BUILTINS.includes(node) ? undefined : node;
  return WORKER_NODE_ONLY_PACKAGES.includes(packageOf(specifier)) ? specifier : undefined;
}

/**
 * The closure report of every driver the members' manifests list, sorted by port key and driver name.
 *
 * @param input - the file list, a reader and the workspace members.
 * @example
 * workerDriverClosure({ files, read, members }).filter((row) => row.worker && !row.clean); // the findings
 */
export function workerDriverClosure(input: WorkerDriverClosureInput): WorkerDriverClosureRow[] {
  const fileSet = new Set(input.files);
  const texts = new Map<string, string | undefined>();
  const read = (path: string): string | undefined => {
    if (!texts.has(path)) texts.set(path, input.read(path));
    return texts.get(path);
  };
  const members = input.members.toSorted((a, b) => b.dir.length - a.dir.length);
  const byName = new Map<string, string>();
  for (const { name, dir } of members) if (name !== undefined) byName.set(name, dir);
  const packages = new Map<string, PackageJson>();
  const packageJson = (dir: string): PackageJson => {
    let found = packages.get(dir);
    if (found === undefined) {
      const text = read(dir === "" ? "package.json" : `${dir}/package.json`);
      try {
        found = text === undefined ? {} : (JSON.parse(text) as PackageJson);
      } catch {
        found = {};
      }
      packages.set(dir, found);
    }
    return found;
  };
  const memberOf = (file: string): string =>
    members.find(({ dir }) => dir === "" || file.startsWith(`${dir}/`))?.dir ?? "";
  const probe = (base: string): string | undefined => {
    const stem = base.replace(/\.(?:m?js|jsx)$/, "");
    for (const suffix of PROBES)
      for (const candidate of stem === base ? [base + suffix] : [base + suffix, stem + suffix])
        if (fileSet.has(candidate)) return candidate;
    return undefined;
  };
  const inMember = (dir: string, targets: readonly string[]): string | undefined => {
    for (const target of targets) {
      const found = probe(posix.normalize(posix.join(dir, target)));
      if (found !== undefined) return found;
    }
    return undefined;
  };
  /** The repository file `specifier` names from `from`, or `undefined` (an external package or no file). */
  const resolve = (from: string, specifier: string): string | undefined => {
    if (specifier.startsWith("./") || specifier.startsWith("../"))
      return probe(posix.normalize(posix.join(posix.dirname(from), specifier)));
    if (specifier.startsWith("#")) {
      const dir = memberOf(from);
      return inMember(dir, lookup(packageJson(dir).imports, specifier));
    }
    if (specifier.includes(":")) return undefined;
    const name = packageOf(specifier);
    const dir = byName.get(name);
    if (dir === undefined) return undefined;
    const subpath = specifier === name ? "." : `.${specifier.slice(name.length)}`;
    return inMember(dir, lookup(packageJson(dir).exports, subpath));
  };

  const edges = new Map<string, string[]>();
  const importsOf = (file: string): string[] => {
    let found = edges.get(file);
    if (found === undefined) {
      const text = SOURCE.test(file) ? read(file) : undefined;
      found = text === undefined ? [] : runtimeImportsOf(file, text);
      edges.set(file, found);
    }
    return found;
  };
  /** Every refused module reachable from `start`, each with its shortest chain (breadth first). */
  const violationsFrom = (start: string): WorkerClosureViolation[] => {
    const parent = new Map<string, string | undefined>([[start, undefined]]);
    const chainTo = (file: string): string[] => {
      const chain: string[] = [];
      for (let at: string | undefined = file; at !== undefined; at = parent.get(at))
        chain.unshift(at);
      return chain;
    };
    const found = new Map<string, WorkerClosureViolation>();
    const queue = [start];
    // An array iterator reads the length on every step, so files pushed below are visited in this same loop.
    for (const file of queue) {
      for (const specifier of importsOf(file)) {
        const module = refused(specifier);
        if (module !== undefined) {
          if (!found.has(module)) found.set(module, { module, chain: chainTo(file) });
          continue;
        }
        const next = resolve(file, specifier);
        if (next === undefined || parent.has(next)) continue;
        parent.set(next, file);
        queue.push(next);
      }
    }
    return [...found.values()].toSorted((a, b) => a.module.localeCompare(b.module));
  };
  /** The file under `barrel`'s folder that declares `className`, a `.driver.ts` file first. */
  const classFile = (barrel: string | undefined, className: string): string | undefined => {
    if (barrel === undefined) return undefined;
    const declares = new RegExp(`\\bclass\\s+${className}\\b`);
    if (declares.test(read(barrel) ?? "")) return barrel;
    const folder = posix.dirname(barrel);
    const candidates = input.files
      .filter(
        (file) =>
          file.startsWith(`${folder}/`) && SOURCE.test(file) && !file.includes("/__tests__/"),
      )
      .toSorted(
        (a, b) =>
          Number(!a.endsWith(".driver.ts")) - Number(!b.endsWith(".driver.ts")) ||
          a.localeCompare(b),
      );
    return candidates.find((file) => declares.test(read(file) ?? ""));
  };

  const rows: WorkerDriverClosureRow[] = [];
  const seen = new Set<string>();
  for (const { dir } of members) {
    if (dir === "" || !fileSet.has(`${dir}/stackra.manifest.json`)) continue;
    let drivers: unknown;
    try {
      drivers = (JSON.parse(read(`${dir}/stackra.manifest.json`) ?? "{}") as { drivers?: unknown })
        .drivers;
    } catch {
      continue; // other checks report a malformed manifest
    }
    if (!Array.isArray(drivers)) continue;
    for (const entry of drivers as ManifestDriver[])
      for (const [driver, cls] of Object.entries(entry.classes ?? {})) {
        const from = cls.from ?? "";
        const className = cls.class ?? "";
        // A member reports its own drivers only; a consumer's manifest repeats a dependency's.
        const owner = from.startsWith("#") ? dir : byName.get(packageOf(from));
        if (owner !== dir || className === "" || seen.has(`${entry.key} ${driver}`)) continue;
        seen.add(`${entry.key} ${driver}`);
        const declared = Array.isArray(cls.runtimes);
        const listed = declared ? (cls.runtimes as unknown[]).map(String) : undefined;
        const entryName = entryOf(from);
        const file = classFile(resolve(`${dir}/package.json`, from), className);
        const violations = file === undefined ? [] : violationsFrom(file);
        rows.push({
          port: entry.port ?? "",
          key: entry.key ?? "",
          driver,
          class: className,
          from,
          entry: entryName,
          file,
          runtimes: listed ?? defaultRuntimes(entryName),
          declared,
          worker: workerLoadable(entryName, listed),
          clean: file !== undefined && violations.length === 0,
          violations,
        });
      }
  }
  return rows.toSorted((a, b) => a.key.localeCompare(b.key) || a.driver.localeCompare(b.driver));
}
