/**
 * Stackra file contract:
 * Purpose: `GEN_COMMAND`, `stackra gen [--check] [--manifests] [--engine] [--backend tsgo|ts6]
 *          [--adopt-existing-migrations]`:
 *          gen-core over the member in the working directory, or at the workspace root over every member with a
 *          `stackra.config.ts`, in two passes.
 *          Pass 1 writes every member's `stackra.manifest.json` (a manifest never waits for a client, so services that
 *          consume each other's clients in a cycle all get one); pass 2 generates the clients and the rest against
 *          those manifests, in rounds (the refused members and the client consumers) until a round writes nothing. `--manifests`
 *          runs pass 1 alone (the bootstrap). `--check` writes nothing and fails on a refusal or a stale file, which
 *          is the CI gate. At a workspace root with a root runway it also writes Claude's `.claude/launch.json`
 *          and VS Code's `dev: …` tasks from the runways (`writeLaunchFiles`); `--check` fails when one is stale. After
 *          the members it writes the bundle of each surface on a Stackra shell line from the services' manifests
 *          (`writeSurfaceBundles`, ADR 0515), never under `--check` (the bundle is never committed).
 *          Under `--json` (`context.report`) the data is each member's outcome (clean, written, stale), every refusal
 *          and warning with its member, code, file (from the working directory), line, column, subject, message and
 *          fix, the members skipped and the launch files; the service runtime's files are a count per member
 *          (`runtimeFiles`), as the text prints them (plan item A48).
 *          `--adopt-existing-migrations` is the one-time upgrade step of a 0.33 app (STA-2877): each service with no
 *          migration lock in its `stackra.manifest.json` locks its own migrations as already applied, a banned
 *          statement included (marked `grandfathered` and warned), so the first 0.34 run does not refuse migrations a
 *          database already ran; a service that has a lock is unchanged, so the later rounds of the same run and every
 *          later run hold new migrations to every check. It writes, so it is refused with `--check` or `--manifests`.
 *          A `migration_banned_adopted` warning prints only in the round that wrote the lock, so the report keeps it
 *          when a later round reruns the member (a client consumer) with that lock.
 *          `--engine` also writes each service's engine tree (the generated app the node engine runs) into its engine
 *          root outside the source tree (`engineRootOf`), which a runway image or compose build reads; without it no
 *          engine file is written anywhere, and none ever into a member (ADR 0091, amendment of 2026-12-09). It writes,
 *          so it is refused with `--check` or `--manifests`.
 * Boundary: runs every member even after one fails, so one run reports everything; only the last round's refusals
 *           print, with every member's warnings (a member that passes too) and an `N warning(s) in M member(s)` line;
 *           exits 1 when any member is not clean, and a warning never changes the exit code. At a workspace root a
 *           member with no `node_modules` (left out by a filtered install) is skipped by name, never refused. A
 *           workspace root whose root runway still carries the engine block 0.34.0 removed is refused once, with the
 *           one `runway_engine_block_removed` text, before any member runs: each service would refuse it alike
 *           (review L7 of plan item V13).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 10 and 22: `stackra gen --check`); ADR 0295 (decisions 1 and 5); ADR 0261;
 *                     ADR 0260 (a cycle between services is allowed at the manifest level);
 *                     STA-2081 (the launch file); plan item V13; STA-2883 (`--json`);
 *                     STA-2877 (`--adopt-existing-migrations`); ADR 0091 (amendment of 2026-12-09: `--engine`);
 *                     STA-3916.
 */
import { existsSync } from "node:fs";
import { join, relative } from "node:path";

import type { GenError } from "@stackra/gen";

import { writeSurfaceBundles } from "#node/dev-surface/functions/write-surface-bundles.function";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { writeLaunchFiles } from "#node/launch-config/functions/write-launch-files.function";
import { runGen } from "#node/functions/run-gen.function";
import { runwayEngineBlockFindings } from "#node/functions/runway-engine-block-findings.function";
import { workspaceMembers } from "#node/functions/workspace-members.function";
import type { CliCommand } from "#node/types/cli-command.type";
import type { GenOutcome } from "#node/types/gen-outcome.type";

/** A finding as `--json` reports it: its member, and its file from the working directory. */
const finding = (member: string, error: GenError) => ({
  member,
  code: error.code,
  file: member === "." ? error.file : `${member}/${error.file}`,
  line: error.line,
  column: error.column,
  subject: error.subject,
  message: error.message,
  fix: error.fix,
});

/**
 * The `--json` data of a run: each member's outcome (its latest run's findings, and every file the run wrote), the
 * findings, the skipped members and the launch files.
 */
const genData = (
  check: boolean,
  outcomes: Iterable<GenOutcome>,
  skipped: readonly string[],
  launch: readonly { readonly file: string; readonly status: string }[],
) => {
  const all = [...outcomes];
  return {
    check,
    clean:
      all.every((outcome) => outcome.clean) && !launch.some(({ status }) => status === "stale"),
    members: all.map(({ member, clean, written, runtimeFiles, stale }) => ({
      member,
      clean,
      written,
      runtimeFiles,
      stale,
    })),
    refusals: all.flatMap(({ member, errors }) => errors.map((error) => finding(member, error))),
    warnings: all.flatMap(({ member, warnings }) =>
      warnings.map((error) => finding(member, error)),
    ),
    skipped,
    launch,
  };
};

/** The `stackra gen` command definition. */
export const GEN_COMMAND: CliCommand = {
  name: "gen",
  summary:
    "Generate the manifest, schemas, wiring and entries (--check: fail when stale; --manifests: manifests only)",
  usage:
    "stackra gen [--check] [--manifests] [--engine] [--backend tsgo|ts6] [--adopt-existing-migrations]",
  options: {
    check: { type: "boolean" },
    backend: { type: "string" },
    manifests: { type: "boolean" },
    // The engine tree, into each service's engine root outside the source tree (ADR 0091, 2026-12-09).
    engine: { type: "boolean" },
    // The one-time upgrade step of a 0.33 app: lock the migrations its databases already applied (STA-2877).
    "adopt-existing-migrations": { type: "boolean" },
  },
  async run({ cwd, values, io, report: reportData }) {
    const backend = values["backend"];
    if (backend !== undefined && backend !== "tsgo" && backend !== "ts6") {
      throw new CliUsageError(`unknown backend: ${String(backend)} (expected tsgo or ts6)`);
    }
    const manifests = values["manifests"] === true;
    if (manifests && values["check"] === true)
      throw new CliUsageError("--manifests writes the manifests; run --check on its own");
    // The adoption writes the first migration lock, which neither a check nor the manifest pass compiles (STA-2877).
    const adopt = values["adopt-existing-migrations"] === true;
    if (adopt && (manifests || values["check"] === true))
      throw new CliUsageError(
        "--adopt-existing-migrations writes the first migration lock; run it on its own, then commit stackra.manifest.json",
      );
    const engine = values["engine"] === true;
    if (engine && (manifests || values["check"] === true))
      throw new CliUsageError(
        "--engine writes the engine tree; run it on its own (a check never compares the engine tree)",
      );
    const options: Parameters<typeof runGen>[1] = {
      check: values["check"] === true,
      ...(engine ? { engine: true } : {}),
      base: cwd,
      ...(backend === "tsgo" || backend === "ts6" ? { backend } : {}),
      ...(adopt ? { adoptExistingMigrations: true } : {}),
    };
    const workspace = existsSync(join(cwd, "pnpm-workspace.yaml"));
    // The removed engine block is one refusal for the whole workspace, printed once instead of once per service.
    const blocked = workspace ? runwayEngineBlockFindings(cwd) : [];
    if (blocked.length > 0) {
      for (const { text } of blocked) io.err(`gen: ${text}\n`);
      return 1;
    }
    const configured = workspace
      ? workspaceMembers(cwd).filter((root) => existsSync(join(root, "stackra.config.ts")))
      : [cwd];
    // A member a filtered install left out (CI's `--filter='!@figentra/playground'`) cannot resolve its @stackra
    // bases, so every class reads as unregistered; skip it by name instead of refusing it.
    const roots = workspace
      ? configured.filter((folder) => existsSync(join(folder, "node_modules")))
      : configured;
    const skipped = configured
      .filter((root) => !roots.includes(root))
      .map((root) => relative(cwd, root));
    for (const folder of skipped) io.out(`gen: skipped ${folder}: not installed\n`);
    // Each member's outcome, for `--json`: the latest run decides whether it is clean, its findings and what is stale,
    // while what it wrote adds up over the manifest pass and every round, so a file pass 1 wrote is still reported when
    // a later round finds nothing left to write (as the text output already printed it). The runtime count adds each
    // run's writes, as the text's count lines do: those files are counted, never named (plan item A48).
    const outcomes = new Map<string, GenOutcome>();
    const keep = (root: string) => (outcome: GenOutcome) => {
      const earlier = outcomes.get(root);
      outcomes.set(
        root,
        earlier === undefined
          ? outcome
          : {
              ...outcome,
              written: [...new Set([...earlier.written, ...outcome.written])],
              runtimeFiles: earlier.runtimeFiles + outcome.runtimeFiles,
            },
      );
    };

    // The dev-server lists (Claude, VS Code) read only the runways, so they are settled before the members (STA-2081).
    const launch =
      workspace && !manifests && existsSync(join(cwd, "runway.yaml"))
        ? writeLaunchFiles(cwd, options.check === true)
        : [];
    for (const { file, status } of launch) {
      if (status === "written") io.out(`gen: wrote ${file}\n`);
      if (status === "stale")
        io.err(`gen: ${file} is stale; run stackra gen at the workspace root\n`);
    }
    const launchStale = launch.some(({ status }) => status === "stale");

    // Pass 1: every manifest. Alone (--manifests) it reports its refusals; otherwise pass 2 reports them.
    if (options.check !== true) {
      const passIo = manifests ? io : { ...io, err: () => {} };
      let written = true;
      for (const root of roots)
        written =
          (await runGen(root, { ...options, pass: "manifests" }, passIo, keep(root))) && written;
      if (manifests) {
        reportData?.(genData(false, outcomes.values(), skipped, launch));
        return written ? 0 : 1;
      }
    }

    // Pass 2 runs in rounds until one writes nothing (gen is deterministic, so a quiet round is the fixed point). A
    // refused member may still write its clients or manifest, and a manifest written late can change the clients of
    // a member already clean, so the next round reruns the members refused and those that consume another service.
    let pending = roots;
    // Each member's lines from its latest run: a member that passes still prints its warnings (STA-2561).
    const report = new Map<string, readonly string[]>();
    for (let round = 1; ; round += 1) {
      const failed: string[] = [];
      let wrote = false;
      const roundIo = {
        ...io,
        out: (text: string) => {
          wrote = true;
          io.out(text);
        },
      };
      for (const root of pending) {
        const lines: string[] = [];
        if (
          !(await runGen(
            root,
            options,
            { ...roundIo, err: (text) => lines.push(text) },
            keep(root),
          ))
        )
          failed.push(root);
        // An adopted banned migration is warned only by the run that wrote the first lock: a later round of the same
        // member runs with that lock and adopts nothing, so its warning is carried into the report (STA-2877).
        const adopted = (report.get(root) ?? []).filter(
          (line) =>
            line.startsWith("warning: ") &&
            line.includes(" migration_banned_adopted ") &&
            !lines.includes(line),
        );
        report.set(root, [...lines, ...adopted]);
      }
      const refused = new Set(failed);
      const next = roots.filter(
        (root) => refused.has(root) || existsSync(join(root, ".stackra", "gen", "clients")),
      );
      if (options.check === true || !wrote || next.length === 0 || round > roots.length) {
        for (const lines of report.values()) for (const line of lines) io.err(line);
        const warned = [...report.values()].map(
          (lines) => lines.filter((line) => line.startsWith("warning: ")).length,
        );
        const warnings = warned.reduce((sum, count) => sum + count, 0);
        if (warnings > 0)
          io.err(
            `gen: ${warnings} warning(s) in ${warned.filter((count) => count > 0).length} member(s)\n`,
          );
        if (options.check === true && failed.length === 0)
          io.out(`gen --check: ${roots.length} member(s) up to date\n`);
        // The console of a Stackra line reads the manifests pass 2 just wrote (ADR 0515 decision 3).
        const bundles =
          workspace && options.check !== true
            ? writeSurfaceBundles(cwd, false)
            : { files: [], errors: [] };
        for (const { file, status } of bundles.files)
          if (status === "written") io.out(`gen: wrote ${file}\n`);
        for (const error of bundles.errors) io.err(`${error}\n`);
        reportData?.(genData(options.check === true, outcomes.values(), skipped, launch));
        return failed.length === 0 && !launchStale && bundles.errors.length === 0 ? 0 : 1;
      }
      pending = next;
    }
  },
};
