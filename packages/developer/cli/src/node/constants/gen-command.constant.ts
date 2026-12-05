/**
 * Stackra file contract:
 * Purpose: `GEN_COMMAND`, `stackra gen [--check] [--manifests] [--backend tsgo|ts6]`: gen-core over the member in the
 *          working directory, or at the workspace root over every member with a `stackra.config.ts`, in two passes.
 *          Pass 1 writes every member's `stackra.manifest.json` (a manifest never waits for a client, so services that
 *          consume each other's clients in a cycle all get one); pass 2 generates the clients and the rest against
 *          those manifests, in rounds (the refused members and the client consumers) until a round writes nothing. `--manifests`
 *          runs pass 1 alone (the bootstrap). `--check` writes nothing and fails on a refusal or a stale file, which
 *          is the CI gate. At a workspace root with a root runway it also writes Claude's `.claude/launch.json`
 *          and VS Code's `dev: …` tasks from the runways (`writeLaunchFiles`), and the app's CI workflow from the root
 *          runway's `ci` block (`writeCiWorkflows`, STA-3278: never over a hand-written file, nothing once the app
 *          ejected or keeps its gate in another workflow); `--check` fails when one is stale, the `ci` block is
 *          invalid, or a marker-less file still holds the Quality Gate. After
 *          the members it writes the bundle of each surface on a Stackra shell line from the services' manifests
 *          (`writeSurfaceBundles`, ADR 0515), never under `--check` (the bundle is never committed).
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
 *                     STA-2081 (the launch file); plan item V13; ADR 0352 (amendment 2026-12-05: the generated CI,
 *                     STA-3278).
 */
import { existsSync } from "node:fs";
import { join, relative } from "node:path";

import { writeCiWorkflows } from "#node/ci-workflow/functions/write-ci-workflows.function";
import { writeSurfaceBundles } from "#node/dev-surface/functions/write-surface-bundles.function";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { writeLaunchFiles } from "#node/launch-config/functions/write-launch-files.function";
import { runGen } from "#node/functions/run-gen.function";
import { runwayEngineBlockFindings } from "#node/functions/runway-engine-block-findings.function";
import { workspaceMembers } from "#node/functions/workspace-members.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** The `stackra gen` command definition. */
export const GEN_COMMAND: CliCommand = {
  name: "gen",
  summary:
    "Generate the manifest, schemas, wiring and entries (--check: fail when stale; --manifests: manifests only)",
  usage: "stackra gen [--check] [--manifests] [--backend tsgo|ts6]",
  options: {
    check: { type: "boolean" },
    backend: { type: "string" },
    manifests: { type: "boolean" },
  },
  async run({ cwd, values, io }) {
    const backend = values["backend"];
    if (backend !== undefined && backend !== "tsgo" && backend !== "ts6") {
      throw new CliUsageError(`unknown backend: ${String(backend)} (expected tsgo or ts6)`);
    }
    const manifests = values["manifests"] === true;
    if (manifests && values["check"] === true)
      throw new CliUsageError("--manifests writes the manifests; run --check on its own");
    const options: Parameters<typeof runGen>[1] = {
      check: values["check"] === true,
      base: cwd,
      ...(backend === "tsgo" || backend === "ts6" ? { backend } : {}),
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
    for (const folder of configured.filter((root) => !roots.includes(root)))
      io.out(`gen: skipped ${relative(cwd, folder)}: not installed\n`);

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
    // The app's CI workflow, rendered from the same root runway (STA-3278). `stale: <file>` is the line the check's gen
    // phase reads as a finding on that file; the hint after it carries no "error" word, so it is not read as a refusal.
    const ci =
      workspace && !manifests && existsSync(join(cwd, "runway.yaml"))
        ? writeCiWorkflows(cwd, options.check === true)
        : [];
    for (const { file, status, message } of ci) {
      if (status === "written") io.out(`gen: wrote ${file}\n`);
      if (status === "stale")
        io.err(
          `stale: ${file}\ngen: ${file} differs from what runway.yaml renders; run stackra gen at the workspace root (a hand edit is overwritten: change runway.yaml, or set ci.eject: true to own the file)\n`,
        );
      if (status === "hand-written")
        io.err(
          `gen: warning: ${file} is hand-written, so gen leaves it alone; delete it to adopt the generated Quality Gate, or set ci.eject: true in runway.yaml to keep it\n`,
        );
      if (status === "hand-written-gate")
        io.err(
          `gen: ${file} holds a hand-written Quality Gate (no generated first line), so nothing checks it against runway.yaml; gen --check and stackra validate fail until you delete it and run stackra gen, or set ci.eject: true in runway.yaml\n`,
        );
      if (status === "gate-elsewhere")
        io.err(
          `gen: wrote no ${file}: the Quality Gate is in ${message ?? "another workflow"}; set ci.eject: true in runway.yaml to keep it there, or move it out and run stackra gen\n`,
        );
      if (status === "invalid")
        io.err(`gen: ${message ?? "runway.yaml: the ci block is invalid"}\n`);
    }
    const launchStale =
      launch.some(({ status }) => status === "stale") ||
      ci.some(
        ({ status }) =>
          status === "stale" ||
          status === "invalid" ||
          // A hand-written gate cannot be written over, so only the check fails on it (a write run must not stop
          // `stackra create` for an app whose starter still ships one).
          (status === "hand-written-gate" && options.check === true),
      );

    // Pass 1: every manifest. Alone (--manifests) it reports its refusals; otherwise pass 2 reports them.
    if (options.check !== true) {
      const passIo = manifests ? io : { ...io, err: () => {} };
      let written = true;
      for (const root of roots)
        written = (await runGen(root, { ...options, pass: "manifests" }, passIo)) && written;
      if (manifests) return written ? 0 : 1;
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
        if (!(await runGen(root, options, { ...roundIo, err: (text) => lines.push(text) })))
          failed.push(root);
        report.set(root, lines);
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
        return failed.length === 0 && !launchStale && bundles.errors.length === 0 ? 0 : 1;
      }
      pending = next;
    }
  },
};
