/**
 * Stackra file contract:
 * Purpose: `delegateToAppCli(args, options)`, the launcher half of the `stackra` binary. Installed once outside any
 *          app (`npm install -g @stackra/cli`, or run once through `pnpm dlx @stackra/cli create <dir>`), the binary
 *          still runs every command with the CLI the app pins: when the app around the working directory installed
 *          its own `@stackra/cli` and this process is not that copy, it starts that copy's bin with the same command
 *          line and the terminal, and resolves with its exit code. A different version is said once on standard
 *          error, naming both. Outside an app, or when the app's copy has no built bin (said once), it resolves
 *          undefined and the caller runs its own copy (so `stackra create` works from the launcher). An app that pins
 *          the CLI but has not installed it, or whose copy names a bin outside its package, never silently gets the
 *          launcher's version: only `install` (`i`), help and `--version` run; every other command line is refused with
 *          one line naming `stackra install`, exit 1. `upgrade` and `upgrade-notes` are never handed over: the launcher
 *          runs them itself, since they move the app's own CLI forward (STA-145).
 * Boundary: starts at most one process (`node <the app's bin>`), never a shell, never a download or an install. It
 *           looks for the app's copy only up to the app's root (`findAppCli`). The child gets `STACKRA_DELEGATED=1`,
 *           and a process that has it never delegates again, so two copies can never hand a command line back and
 *           forth; a user sets it to force the launcher's own copy.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (open problem a, bootstrap: a global launcher installed once
 *                     that starts `create`; decision 4); ADR 0083 (the `stackra` binary); ADR 0515 (`create`);
 *                     front-door review of 2026-12-04 (M2, M3).
 */
import { spawn } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";

import { findAppCli } from "#node/front-door/functions/find-app-cli.function";
import type { CliIo } from "#node/types/cli-io.type";

/** The variable that marks a delegated run (and lets a user force the launcher's own copy). */
const DELEGATED = "STACKRA_DELEGATED";

/** First words the launcher's own copy may still answer when the app's copy cannot run: installing it, and help. */
const WITHOUT_APP_CLI: ReadonlySet<string> = new Set([
  "install",
  "i",
  "help",
  "--help",
  "-h",
  "--version",
  "-V",
]);

/**
 * First words the launcher always answers itself, never the app's copy: `upgrade` moves the app's own CLI to a newer
 * release and `upgrade-notes` prints notes newer than it, so the app's (older) copy cannot stand in for either; it may
 * not even know the command (STA-145).
 */
const LAUNCHER_COMMANDS: ReadonlySet<string> = new Set(["upgrade", "upgrade-notes"]);

/** True when `args` only installs, asks for help or asks for the version, so the launcher's copy may answer. */
function answerableWithoutAppCli(args: readonly string[]): boolean {
  const head = args.includes("--") ? args.slice(0, args.indexOf("--")) : args;
  const first = args[0];
  return (
    first === undefined ||
    WITHOUT_APP_CLI.has(first) ||
    head.includes("--help") ||
    head.includes("-h")
  );
}

/** Starts `node <entry> <args>` with the terminal and resolves with its exit code. */
type RunEntry = (
  entry: string,
  args: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
) => Promise<number>;

/** A signal listener that does nothing: while the child runs, SIGINT is the child's to handle. */
const ignore = (): void => undefined;

/** The real start: this Node binary, the app's bin file, the shared terminal; Ctrl-C reaches the child first. */
const runEntry: RunEntry = (entry, args, env) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, [entry, ...args], { stdio: "inherit", env });
    // The terminal sends SIGINT to both processes; this one waits for the child's own exit code instead of dying first.
    const forward = () => child.kill("SIGTERM");
    process.on("SIGINT", ignore);
    process.on("SIGTERM", forward);
    const settle = (code: number) => {
      process.off("SIGINT", ignore);
      process.off("SIGTERM", forward);
      resolve(code);
    };
    child.on("error", () => settle(127));
    child.on("close", (code) => settle(code ?? 1));
  });

/** The real path of `path`, or `path` when it cannot be resolved. */
function real(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/**
 * Hands the command line to the app's own CLI, or resolves undefined to run this copy.
 *
 * @param args - the command line without the program name.
 * @param options - `cwd`; `self` (this copy's package folder and version); `env` (the environment passed on); `io`
 *                  (where the notes go); `run` (replaces the real process start, for tests).
 * @example
 * process.exitCode =
 *   (await delegateToAppCli(argv, { cwd, self, env: process.env, io: PROCESS_IO })) ?? (await runCli(argv, PROCESS_IO));
 */
export async function delegateToAppCli(
  args: readonly string[],
  options: {
    readonly cwd: string;
    readonly self: { readonly root: string; readonly version: string };
    readonly env: Readonly<Record<string, string | undefined>>;
    readonly io: CliIo;
    readonly run?: RunEntry;
  },
): Promise<number | undefined> {
  if (options.env[DELEGATED] === "1") return undefined;
  // `upgrade` and `upgrade-notes` run in this copy, whatever the app pins or has installed.
  if (LAUNCHER_COMMANDS.has(args[0] ?? "")) return undefined;
  const search = findAppCli(options.cwd);
  // Not in an app: this copy runs (`create`, or a command that needs no app).
  if (search.kind === "none") return undefined;
  if (search.kind !== "found") {
    if (answerableWithoutAppCli(args)) return undefined;
    const why =
      search.kind === "missing"
        ? `this app pins @stackra/cli ${search.pin} (${search.manifest}) but has not installed it`
        : search.reason;
    options.io.err(
      `stackra: ${why}; run stackra install, then the command again (the launcher ${options.self.version} does not stand in for it)\n`,
    );
    return 1;
  }
  const app = search.cli;
  // pnpm links the package, so compare real folders: the app's own bin resolves to the same folder as this copy.
  if (real(app.root) === real(options.self.root)) return undefined;
  if (!existsSync(app.entry)) {
    options.io.err(
      `stackra: this app's @stackra/cli ${app.version} has no built bin (${app.entry}); running the launcher's copy ${options.self.version}\n`,
    );
    return undefined;
  }
  if (app.version !== options.self.version)
    options.io.err(
      `stackra: this app pins @stackra/cli ${app.version}; running it (the launcher is ${options.self.version})\n`,
    );
  return (options.run ?? runEntry)(app.entry, args, { ...options.env, [DELEGATED]: "1" });
}
