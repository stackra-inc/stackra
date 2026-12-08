/**
 * Stackra file contract:
 * Purpose: `ORM_COMPILE_DEPS`, the real bundle and load of `compileWorkerOrmFunctions` (STA-3765): esbuild from the
 *          member's own wrangler (the bundler that also bundles its Worker, so decorators are lowered the same way)
 *          bundles the member's files to one ES module with every package import left external, and a fresh Node
 *          child process imports it and runs its `compileOrmFunctions` once.
 * Boundary: the CLI does not depend on esbuild; the member's wrangler does, so a member without wrangler is refused
 *           with the fix. Only the member's own files (`#` imports and relative paths) are bundled: Node loads each
 *           `@stackra/*` package once from the member's `node_modules`, so the entities register in the same
 *           `@stackra/database` the compile reads. The compile runs in a child process, never in the CLI's own:
 *           `registerEntities` keeps the first schema of each table for the life of a process, so a second compile in
 *           the same process (`stackra dev` re-exporting after an edit) would silently compile the entities as they
 *           were before the edit. The child gets only the variables a Node process needs to start (`CHILD_ENV`), never
 *           the deploy's tokens: the registrations a Worker loads read no environment.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2 and 3).
 */
import { execFile } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

import type { OrmCompileDeps } from "#node/runway-deploy/types/orm-compile-deps.type";

/** A package import (bare or `node:`), which stays external; `#` imports and paths are the member's own files. */
const PACKAGE_IMPORT = /^[^./#]/;

/** The part of esbuild's API this step calls (the CLI does not depend on esbuild; the member's wrangler does). */
interface Esbuild {
  readonly build: (options: {
    readonly stdin: { contents: string; resolveDir: string; sourcefile: string; loader: "ts" };
    readonly absWorkingDir: string;
    readonly bundle: true;
    readonly platform: "node";
    readonly format: "esm";
    readonly target: string;
    readonly outfile: string;
    readonly logLevel: "silent";
    readonly plugins: readonly {
      name: string;
      setup: (build: {
        onResolve: (
          options: { filter: RegExp },
          callback: (args: { path: string }) => { path: string; external: boolean },
        ) => void;
      }) => void;
    }[];
  }) => Promise<unknown>;
}

/** What the bundle's `compileOrmFunctions` answers (the module source, its function count and MikroORM's version). */
type CompiledOrmModule = ReturnType<
  NonNullable<Awaited<ReturnType<OrmCompileDeps["load"]>>["compileOrmFunctions"]>
>;

/** `execFile` as a promise; it rejects with the child's stderr attached when the child exits non-zero. */
const run = promisify(execFile);

/**
 * The child's program (`node --input-type=module -e`): imports the bundle (argv 1, a file URL), runs its
 * `compileOrmFunctions` and writes what it answers, or `null` when the bundle exports none, as JSON to argv 2. A file,
 * not stdout, so a registration that logs cannot corrupt the result.
 */
const CHILD = [
  'import { writeFileSync } from "node:fs";',
  "const [bundle, out] = process.argv.slice(1);",
  "const loaded = await import(bundle);",
  'const compiled = typeof loaded.compileOrmFunctions === "function" ? loaded.compileOrmFunctions() : null;',
  "writeFileSync(out, JSON.stringify(compiled));",
].join("\n");

/** The variables the child keeps: what Node needs to start and find its temp folder on each OS. No token passes. */
const CHILD_ENV = [
  "PATH",
  "HOME",
  "TMPDIR",
  "TEMP",
  "TMP",
  "SYSTEMROOT",
  "USERPROFILE",
  "LANG",
] as const;

/**
 * The child's environment: only the `CHILD_ENV` variables of `env` that are set.
 *
 * @param env - the CLI's own environment.
 * @example
 * childEnv({ PATH: "/usr/bin", CLOUDFLARE_API_TOKEN: "…" }); // { PATH: "/usr/bin" }
 */
function childEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(
    CHILD_ENV.flatMap((name) => (env[name] === undefined ? [] : [[name, env[name]]])),
  );
}

/** The esbuild of the member's wrangler: the bundler that also bundles the Worker. */
async function memberEsbuild(folder: string): Promise<Esbuild> {
  let wrangler: string;
  try {
    wrangler = createRequire(join(folder, "package.json")).resolve("wrangler");
  } catch {
    throw new Error(
      `${folder} does not resolve wrangler, which bundles its Worker: add wrangler to its devDependencies (\`catalog:\`)`,
    );
  }
  const esbuild = createRequire(wrangler).resolve("esbuild");
  return (await import(pathToFileURL(esbuild).href)) as Esbuild;
}

/** The real bundle and load. */
export const ORM_COMPILE_DEPS: OrmCompileDeps = {
  bundle: async (folder, contents, outfile) => {
    const esbuild = await memberEsbuild(folder);
    await esbuild.build({
      stdin: { contents, resolveDir: folder, sourcefile: "orm-compile.ts", loader: "ts" },
      absWorkingDir: folder,
      bundle: true,
      platform: "node",
      format: "esm",
      target: "node22",
      outfile,
      logLevel: "silent",
      plugins: [
        {
          name: "stackra-packages-external",
          setup(build) {
            build.onResolve({ filter: PACKAGE_IMPORT }, (args) => ({
              path: args.path,
              external: true,
            }));
          },
        },
      ],
    });
  },
  load: async (file) => {
    const result = `${file}.result.json`;
    try {
      await run(
        process.execPath,
        ["--input-type=module", "-e", CHILD, pathToFileURL(file).href, result],
        {
          env: childEnv(process.env),
          maxBuffer: 16 * 1024 * 1024,
          windowsHide: true,
        },
      );
    } catch (error) {
      // execFile's error carries the child's stderr: its last lines name what the registrations or MikroORM refused
      const stderr = (error as { stderr?: unknown }).stderr;
      const tail = typeof stderr === "string" ? stderr.trim().split("\n").slice(-5).join("\n") : "";
      throw new Error(`the compile process failed${tail === "" ? "" : `: ${tail}`}`, {
        cause: error,
      });
    }
    try {
      const compiled = JSON.parse(readFileSync(result, "utf8")) as CompiledOrmModule | null;
      return compiled === null ? {} : { compileOrmFunctions: () => compiled };
    } finally {
      rmSync(result, { force: true });
    }
  },
};
