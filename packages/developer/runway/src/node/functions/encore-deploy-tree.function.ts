/**
 * Stackra file contract:
 * Purpose: `encoreDeployTree(request)`, the commit an Encore Cloud push ships. Encore builds the tree it receives, and
 *          the generated app is gitignored, so the source commit alone has no app. The repository root is the Encore
 *          app root, holding every service member of the product as one app (Pub/Sub topics and subscriptions only
 *          work inside one app, and a relay imports its producers' topics). In a temporary checkout of the source
 *          commit it adds each service member's generated outputs (`.stackra/`), its engine tree's generated services
 *          (`stackra-encore/`, from the member's engine root outside the source tree, `engineRootOf`, where
 *          `stackra gen --engine` wrote them: ADR 0091, amendment of 2026-12-09) and every workspace package's build
 *          output (`dist/`, `.stackra/`), rewrites each service member's `#` imports (package.json `imports`) to
 *          relative paths through that member's own map, since Encore resolves neither `imports` nor a per-member
 *          tsconfig, drops the members' `__tests__` folders (Encore parses every TypeScript file under the root),
 *          writes the engine tree's `encore.app` at the root with the configured app id (`request.app`, from
 *          `RunwayConfig.encoreApp`, never from the runway file or the generated files' own `id`), and commits that
 *          tree as the deploy commit: a parentless commit whose message names the source commit, so a shallow CI
 *          checkout pushes it whole.
 *          The compiled migration stream is the one member output it never copies: a service commits it
 *          (`.stackra/migrations`), so the deploy commit carries the source commit's files, byte for byte, and what the
 *          pull request showed and Squawk linted is what deploys. A working tree whose gen wrote other SQL (a missing,
 *          extra or different file) is refused before anything is committed, never deployed in its place (STA-2788).
 *          The engine's copy Encore applies (`stackra-encore/<service>/migrations`) comes with the engine tree: gen
 *          derives it from that same stream, so it matches the commit once the stream does.
 * Boundary: reads the repository and the engine roots, and writes only the temporary checkout (`git worktree add`),
 *           removed by `dispose`; runs `git` through the given runner. A repository with no service whose engine tree
 *           is written gets `undefined`, and the caller pushes the source commit as it is.
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2: the generated Encore app), ADR 0289 (decision 5: Encore Cloud), ADR 0233
 *                     (package.json imports), ADR 0159 (decision 3: the compiled migrations Squawk lints), STA-136,
 *                     STA-2155, STA-2194, STA-2788 (the committed compiled migrations are what deploys),
 *                     ADR 0091 (amendment of 2026-12-09: the engine tree outside the member), STA-3916.
 */
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { LINE_CHECKOUT_SETTINGS } from "#node/constants/line-checkout-settings.constant";
import { engineRootOf } from "#node/functions/engine-root-of.function";
import { workspacePackages } from "#node/functions/workspace-packages.function";
import type { EncoreDeployTree } from "#node/types/encore-deploy-tree.type";
import type { EncoreDeployTreeRequest } from "#node/types/encore-deploy-tree-request.type";

/** The generated Encore app file of a service, at its engine root (ADR 0091, amendments of 2026-11-09 and 2026-12-09). */
const GENERATED_APP = "encore.app";

/**
 * A service member's generated Encore services (`@stackra/gen`'s `ENCORE_SERVICES_DIR`), outside `.stackra`: Encore skips
 * dot folders when it discovers services.
 */
const ENCORE_SERVICES = "stackra-encore";

/** The build outputs a deploy tree carries from each workspace package and service member. */
const OUTPUTS = ["dist", ".stackra"] as const;

/** A member's compiled migration stream (`@stackra/gen`'s `MIGRATIONS_DIR`), committed (STA-2788). */
const MIGRATIONS = ".stackra/migrations";

/** The folders of a service member whose TypeScript files may import through `#` aliases. */
const SOURCES = ["src", ".stackra", ENCORE_SERVICES] as const;

/** A static, re-exported, side-effect or dynamic import of a `#` alias: lead, quote, specifier. */
const ALIAS_IMPORT = /(from\s+|import\s*\(\s*|import\s+)(["'])(#[^"']+)\2/g;

/** The service members whose engine tree is written, relative to the repository. */
function serviceApps(repository: string, engineRoot: (member: string) => string): string[] {
  const services = join(repository, "services");
  if (!existsSync(services)) return [];
  return readdirSync(services, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        existsSync(join(engineRoot(join(services, entry.name)), GENERATED_APP)),
    )
    .map((entry) => join("services", entry.name))
    .toSorted();
}

/** The committed compiled migrations of the member at `root`: each `.sql` file of `.stackra/migrations`, by path. */
function compiledMigrations(root: string): Map<string, string> {
  const files = new Map<string, string>();
  const dir = join(root, MIGRATIONS);
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true }))
    if (entry.isFile() && entry.name.endsWith(".sql"))
      files.set(`${MIGRATIONS}/${entry.name}`, readFileSync(join(dir, entry.name), "utf8"));
  return files;
}

/** The member-relative paths whose compiled SQL differs between two members: missing, extra or changed. */
function migrationDrift(committed: Map<string, string>, generated: Map<string, string>): string[] {
  return [...new Set([...committed.keys(), ...generated.keys()])]
    .filter((path) => committed.get(path) !== generated.get(path))
    .toSorted();
}

/** The file a `#` specifier names through `imports`, the member's package.json map, or `undefined`. */
function aliasTarget(
  root: string,
  imports: Record<string, unknown>,
  spec: string,
): string | undefined {
  for (const [key, value] of Object.entries(imports)) {
    const prefix = key.endsWith("*") ? key.slice(0, -1) : undefined;
    if (prefix === undefined ? spec !== key : !spec.startsWith(prefix)) continue;
    const rest = prefix === undefined ? "" : spec.slice(prefix.length);
    for (const target of Array.isArray(value) ? value : [value]) {
      if (typeof target !== "string") continue;
      const path = join(root, target.replace("*", rest));
      if (existsSync(path) && statSync(path).isFile()) return path;
    }
  }
  return undefined;
}

/**
 * Rewrites the `#` imports of every TypeScript file under the member's sources to relative paths, in place, and drops
 * its `__tests__` folders. Returns the specifiers no target was found for.
 */
function rewriteMember(root: string): string[] {
  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as Record<
    string,
    unknown
  >;
  const imports =
    typeof manifest["imports"] === "object" && manifest["imports"] !== null
      ? (manifest["imports"] as Record<string, unknown>)
      : {};
  const unresolved: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "__tests__") rmSync(path, { recursive: true, force: true });
        else if (entry.name !== "node_modules") walk(path);
        continue;
      }
      if (!/\.tsx?$/.test(entry.name)) continue;
      const text = readFileSync(path, "utf8");
      const next = text.replace(ALIAS_IMPORT, (all, lead: string, quote: string, spec: string) => {
        const target = aliasTarget(root, imports, spec);
        if (target === undefined) {
          unresolved.push(`${relative(root, path)}: ${spec}`);
          return all;
        }
        let rel = relative(dirname(path), target)
          .replace(/\.tsx?$/, "")
          .replace(/\/index$/, "");
        if (!rel.startsWith(".")) rel = `./${rel}`;
        return `${lead}${quote}${rel}${quote}`;
      });
      if (next !== text) writeFileSync(path, next);
    }
  };
  for (const source of SOURCES) if (existsSync(join(root, source))) walk(join(root, source));
  return unresolved;
}

/**
 * Builds the deploy commit of the repository's generated Encore app: every service member in one app at the root.
 *
 * @param request - the repository, the source commit and the command runner.
 * @returns the deploy tree, or `undefined` when the repository has no generated service app.
 * @throws RunwayUnresolvedError when a `#` import resolves through no member's map, before anything is committed.
 * @throws RunwayUnresolvedError when a member's compiled migrations in the working tree differ from the commit's, before
 *         anything is committed: the deploy applies only committed SQL.
 * @example
 * const tree = await encoreDeployTree({ repository: ".", sha, app: config.encoreApp, run: runProgram });
 * if (tree !== undefined) await run("git", ["push", "encore://acme", `+${tree.sha}:refs/heads/main`], {});
 */
export async function encoreDeployTree(
  request: EncoreDeployTreeRequest,
): Promise<EncoreDeployTree | undefined> {
  const { repository, sha, app, run } = request;
  const engineRoot = request.engineRoot ?? ((member: string) => engineRootOf(member));
  const members = serviceApps(repository, engineRoot);
  if (members.length === 0) return undefined;
  const tree = mkdtempSync(join(tmpdir(), "stackra-encore-"));
  await run("git", ["worktree", "add", "--detach", tree, sha], { cwd: repository });
  const dispose = async (): Promise<void> => {
    rmSync(tree, { recursive: true, force: true });
    await run("git", ["worktree", "prune"], { cwd: repository });
  };
  try {
    // The deploy applies the commit's compiled SQL, never what gen wrote at deploy: a difference is refused.
    const drift = members.flatMap((member) =>
      migrationDrift(
        compiledMigrations(join(tree, member)),
        compiledMigrations(join(repository, member)),
      ).map((path) => `${member}/${path}`),
    );
    if (drift.length > 0)
      throw new RunwayUnresolvedError(
        `${drift.length} compiled migration file(s) in the working tree differ from commit ${sha} (${drift.slice(0, 5).join("; ")}); a deploy applies only the committed SQL: run \`stackra gen\`, commit the compiled migrations and deploy that commit`,
      );
    const added: string[] = [];
    const folders = [
      ...members,
      ...[...workspacePackages(repository).values()].map((pkg) => relative(repository, pkg.dir)),
    ];
    for (const folder of new Set(folders))
      for (const output of OUTPUTS) {
        const from = join(repository, folder, output);
        if (!existsSync(from)) continue;
        cpSync(from, join(tree, folder, output), {
          recursive: true,
          // The commit's compiled migrations stay as committed; none is copied over them (STA-2788).
          filter: (path) =>
            !path.split(/[\\/]/).includes("node_modules") &&
            relative(join(repository, folder), path).split(sep).join("/") !== MIGRATIONS,
        });
        added.push(join(folder, output));
      }
    // Each member's engine services, from its engine root outside the source tree (ADR 0091, 2026-12-09).
    for (const member of members) {
      const from = join(engineRoot(join(repository, member)), ENCORE_SERVICES);
      if (!existsSync(from)) continue;
      cpSync(from, join(tree, member, ENCORE_SERVICES), { recursive: true });
      added.push(join(member, ENCORE_SERVICES));
    }

    const unresolved = members.flatMap((member) =>
      rewriteMember(join(tree, member)).map((line) => `${member}/${line}`),
    );
    if (unresolved.length > 0)
      throw new RunwayUnresolvedError(
        `${unresolved.length} \`#\` import(s) resolve through no package.json imports entry: ${unresolved.slice(0, 5).join("; ")}`,
      );
    // The engine tree's encore.app is outside the copied outputs, so it comes from the first member's engine root;
    // its `id` is replaced by the configured one, so the pushed app is the one the environment names.
    const generated = JSON.parse(
      readFileSync(join(engineRoot(join(repository, members[0] as string)), GENERATED_APP), "utf8"),
    ) as Record<string, unknown>;
    writeFileSync(
      join(tree, "encore.app"),
      `${JSON.stringify({ ...generated, id: app }, null, 2)}\n`,
    );

    // The members' folders whole: rewritten sources, dropped tests and the copied outputs.
    await run("git", ["add", "--all", "--force", "--", ...members, ...added, "encore.app"], {
      cwd: tree,
    });
    // A parentless commit: Encore's remote refuses a push that ends on a shallow clone's boundary ("shallow update
    // not allowed", a CI checkout at depth 1), and the product's history is not Encore's to hold.
    const files = (await run("git", ["write-tree"], { cwd: tree })).trim();
    const deploy = (
      await run(
        "git",
        [
          ...LINE_CHECKOUT_SETTINGS.gitIdentity,
          "commit-tree",
          files,
          "-m",
          `runway: the Encore app of ${members.join(", ")} at ${sha}`,
        ],
        { cwd: tree },
      )
    ).trim();
    return { sha: deploy, members, dir: tree, dispose };
  } catch (error) {
    await dispose();
    throw error;
  }
}
