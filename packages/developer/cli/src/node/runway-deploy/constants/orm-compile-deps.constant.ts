/**
 * Stackra file contract:
 * Purpose: `ORM_COMPILE_DEPS`, the real bundle and load of `compileWorkerOrmFunctions` (STA-3765): esbuild from the
 *          member's own wrangler (the bundler that also bundles its Worker, so decorators are lowered the same way)
 *          bundles the member's files to one ES module with every package import left external, and Node imports it
 *          under a fresh URL each time.
 * Boundary: the CLI does not depend on esbuild; the member's wrangler does, so a member without wrangler is refused
 *           with the fix. Only the member's own files (`#` imports and relative paths) are bundled: Node loads each
 *           `@stackra/*` package once from the member's `node_modules`, so the entities register in the same
 *           `@stackra/database` the compile reads.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2 and 3).
 */
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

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
  // a fresh URL each time, so a re-export in the same process (stackra dev's hot reload) loads the new bundle
  load: async (file) => import(`${pathToFileURL(file).href}?t=${Date.now()}`),
};
