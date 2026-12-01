#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: `runway secrets decrypt` without the Stackra registry (STA-2954): runs @stackra/runway's own
 *          `decryptScope` and `exportToGithubEnv` straight from `packages/developer/runway/src` of the checkout this
 *          action came from (the same ref, so the two never drift), with Node's built-in TypeScript type stripping and
 *          no install. A `module.registerHooks` resolve hook maps runway's `#core/*` and `#node/*` imports to their
 *          `.ts` files. Same flags as the command: `--scope <scope> [--dir <dir>] [--names A,B]`.
 * Boundary: no network and no package manager; the decrypt is sops with the job's own Cloud KMS identity, exactly as
 *           the published command. Values stay in memory until they are masked and appended to GITHUB_ENV; output is
 *           names and a count, never a value. Exit 0 when exported, 1 when the decrypt or export refused (fixed,
 *           value-free messages; retrying through the registry would refuse the same way), 3 when the runway source
 *           could not be loaded (the action then falls back to the registry).
 * Runtime: node >= 22.18 with `module.registerHooks` (the repository pins node 24 in mise.toml)
 * Governing contract: ADR 0525 (SOPS and Cloud KMS; CI decrypts in place); ADR 0257; ADR 0173.
 */
import { existsSync } from "node:fs";
import * as nodeModule from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

/** The exit code that tells the action to fall back to the registry. */
const SOURCE_UNAVAILABLE = 3;

/** runway's source folder at this action's ref. */
const SOURCE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../packages/developer/runway/src",
);

/** runway's subpath imports (package.json `imports`) that the decrypt closure uses. */
const SUBPATH = /^#(core|node)\/(.+)$/;

/** Prints a runner error annotation; `message` is always value-free. */
function fail(message, code) {
  process.stdout.write(`::error title=secrets-decrypt::${message}\n`);
  process.exit(code);
}

/** `#core/x/y` from inside runway's source as the `.ts` file it names, or `undefined`. */
function resolveSubpath(specifier, parentURL) {
  const match = SUBPATH.exec(specifier);
  if (match === null || parentURL === undefined) return undefined;
  if (!parentURL.startsWith(pathToFileURL(SOURCE).href)) return undefined;
  const base = join(SOURCE, match[1], match[2]);
  for (const file of [`${base}.ts`, join(base, "index.ts")])
    if (existsSync(file)) return pathToFileURL(file).href;
  return undefined;
}

let decryptScope;
let exportToGithubEnv;
try {
  if (typeof nodeModule.registerHooks !== "function")
    throw new Error(`node ${process.version} has no module.registerHooks`);
  if (!existsSync(SOURCE)) throw new Error("no packages/developer/runway/src beside this action");
  nodeModule.registerHooks({
    resolve(specifier, context, nextResolve) {
      const url = resolveSubpath(specifier, context.parentURL);
      return url === undefined ? nextResolve(specifier, context) : { url, shortCircuit: true };
    },
  });
  const functions = pathToFileURL(join(SOURCE, "node/functions/")).href;
  ({ decryptScope } = await import(new URL("decrypt-scope.function.ts", functions).href));
  ({ exportToGithubEnv } = await import(
    new URL("export-to-github-env.function.ts", functions).href
  ));
} catch (error) {
  // An import failure names a file or a module, never a value: no secret has been read yet.
  process.stdout.write(
    `::warning title=secrets-decrypt::runway source could not be loaded (${String(error?.message ?? error).split("\n")[0]})\n`,
  );
  process.exit(SOURCE_UNAVAILABLE);
}

let flags;
try {
  ({ values: flags } = parseArgs({
    options: {
      scope: { type: "string" },
      dir: { type: "string", default: ".secrets" },
      names: { type: "string" },
    },
    strict: true,
  }));
} catch (error) {
  fail(String(error?.message ?? error), 1);
}

const envFile = process.env["GITHUB_ENV"];
if (flags.scope === undefined) fail("--scope is required", 1);
if (envFile === undefined || envFile === "")
  fail(
    "no GITHUB_ENV: secrets decrypt only writes into a GitHub Actions job's environment, never to output",
    1,
  );
const names = flags.names
  ?.split(",")
  .map((name) => name.trim())
  .filter((name) => name !== "");

try {
  const values = await decryptScope({
    dir: resolve(process.cwd(), flags.dir),
    scope: flags.scope,
    names,
  });
  const exported = exportToGithubEnv(values, { envFile });
  process.stdout.write(`${flags.scope}: ${exported.length} exported (${exported.join(", ")})\n`);
} catch (error) {
  // decryptScope and exportToGithubEnv throw fixed messages only (sops' own text is never repeated).
  fail(
    error?.name === "RunwayUnresolvedError" ? error.message : `${flags.scope}: the decrypt failed`,
    1,
  );
}
