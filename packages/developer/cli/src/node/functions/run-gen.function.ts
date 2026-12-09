/**
 * Stackra file contract:
 * Purpose: `runGen(root, options, io)`, one gen run over one member as the CLI prints it: every refusal in gen's
 *          two-line form, each warning (`warning: `, never a failure) and each info notice (`info: `, not counted as a
 *          warning), then the files written, or with `check` the files that are stale; `pass: "manifests"` runs
 *          gen's manifest pass alone; `adoptExistingMigrations` is `stackra gen --adopt-existing-migrations`, passed to
 *          gen as it is (STA-2877); `engine` also writes a service's engine tree into its engine root outside the
 *          source tree (`engineRootOf`, ADR 0091 amendment of 2026-12-09). It resolves true when the member is clean: no refusal, and with `check` nothing
 *          stale. The service runtime's generated files (their paths carry the runtime vendor's name) are written as
 *          one count line, `wrote <member>: <n> service runtime file(s)`, never path by path (plan item A48).
 *          `onOutcome` gets the same run as data (`GenOutcome`), for `stackra gen --json`: the written list follows the
 *          text, so the service runtime's files are a count (`runtimeFiles`) there too, never their paths.
 * Boundary: gen writes only under the member root and, on a refusal, nothing but the client files and manifest it
 *           lists; a check writes nothing. Gen gets `loadWithVite` as its module loader, so a member's resource trees
 *           are recorded (STA-1947).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 10, 22 and 26: the committed manifest, `stackra gen --check`, refusals
 *                     print their fix); ADR 0295 (decision 5); ADR 0101 (Enforcement: gen warns); plan item A48
 *                     (2026-12-04 amendment, step B: gen's `wrote` lines); STA-2883; STA-2877 (the one-time
 *                     migration adoption).
 */
import { relative } from "node:path";

import { formatGenError } from "@stackra/gen";
import { generate } from "@stackra/gen/node";
import { engineRootOf } from "@stackra/runway/node";

import { loadWithVite } from "#node/functions/load-with-vite.function";
import type { CliIo } from "#node/types/cli-io.type";
import type { GenOutcome } from "#node/types/gen-outcome.type";

/**
 * A generated path of the service runtime (`stackra-encore/…`, `encore.app`, `.stackra/gen/encore-*.d.ts`). Internal
 * pattern: such a path is counted, never printed, since the folder and file names are the runtime vendor's.
 */
const RUNTIME_PATH = /encore/i;

/**
 * Writes one `wrote` line per changed file, except the service runtime's files, which share one count line.
 *
 * @param where - the member, relative to the printed base.
 * @param changed - the changed paths, relative to the member.
 * @param io - where the lines go.
 */
function printWritten(where: string, changed: readonly string[], io: CliIo): void {
  const runtime = changed.filter((path) => RUNTIME_PATH.test(path)).length;
  for (const path of changed) if (!RUNTIME_PATH.test(path)) io.out(`wrote ${where}/${path}\n`);
  if (runtime > 0)
    io.out(`wrote ${where}: ${runtime} service runtime file${runtime === 1 ? "" : "s"}\n`);
}

/**
 * Runs gen on the member at `root` and prints the outcome.
 *
 * @param root - the member root.
 * @param options - `check` compares instead of writing; `backend` picks the TypeScript host; `base` is the folder
 *                  printed paths are relative to (default: the working directory); `pass: "manifests"` writes the
 *                  manifest alone; `adoptExistingMigrations` locks a 0.33 service's applied migrations once
 *                  (gen ignores it for a service that has a migration lock).
 * @param io - where the outcome is printed.
 * @param onOutcome - gets the outcome as data once it is printed.
 * @throws Error when gen cannot read the member's package.json, tsconfig or a dependency manifest.
 * @example
 * const clean = await runGen("packages/commerce/loyalty-kit", { check: true }, PROCESS_IO);
 */
export async function runGen(
  root: string,
  options: {
    readonly check?: boolean;
    readonly backend?: "tsgo" | "ts6";
    readonly base?: string;
    readonly pass?: "manifests";
    readonly adoptExistingMigrations?: boolean;
    /**
     * Also write a service's engine tree into its engine root outside the source tree (`engineRootOf`; ADR 0091,
     * amendment of 2026-12-09): `stackra gen --engine`, and the engine's own commands.
     */
    readonly engine?: boolean;
  },
  io: CliIo,
  onOutcome?: (outcome: GenOutcome) => void,
): Promise<boolean> {
  const where = relative(options.base ?? process.cwd(), root) || ".";
  const {
    errors,
    changed,
    warnings = [],
  } = await generate(root, {
    ...(options.check === undefined ? {} : { check: options.check }),
    ...(options.backend === undefined ? {} : { backend: options.backend }),
    ...(options.pass === undefined ? {} : { pass: options.pass }),
    ...(options.adoptExistingMigrations === true ? { adoptExistingMigrations: true } : {}),
    ...(options.engine === true && options.check !== true ? { engine: engineRootOf(root) } : {}),
    loader: loadWithVite,
  });
  const done = (clean: boolean, written: readonly string[], stale: readonly string[]): boolean => {
    // As `printWritten` prints them: the runtime's files are counted, so `--json` names no runtime vendor either (A48).
    onOutcome?.({
      member: where,
      clean,
      errors,
      warnings,
      written: written.filter((path) => !RUNTIME_PATH.test(path)),
      runtimeFiles: written.filter((path) => RUNTIME_PATH.test(path)).length,
      stale,
    });
    return clean;
  };
  for (const error of errors) io.err(`${where}/${formatGenError(error)}\n`);
  // An info notice prints as `info:` and is not counted among the warnings (`gen-command`).
  for (const warning of warnings) {
    const label = warning.severity === "info" ? "info" : "warning";
    io.err(`${label}: ${where}/${formatGenError(warning)}\n`);
  }
  if (errors.length > 0) {
    // A refused run may still have written its clients and manifest, which the next round resolves against.
    printWritten(where, changed, io);
    const what = changed.length > 0 ? "only the files listed were written" : "nothing was written";
    io.err(`gen: ${errors.length} error(s) in ${where}; ${what}\n`);
    return done(false, changed, []);
  }
  if (options.check === true) {
    for (const path of changed) io.err(`stale: ${where}/${path}\n`);
    if (changed.length > 0) {
      io.err(`gen --check: ${where} is out of date; run \`stackra gen\` and commit the result\n`);
      return done(false, [], changed);
    }
    return done(true, [], []);
  }
  printWritten(where, changed, io);
  return done(true, changed, []);
}
