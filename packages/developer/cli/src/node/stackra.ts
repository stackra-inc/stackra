#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: the `stackra` binary (package.json `bin`, built to `dist/stackra.mjs`): first the launcher step
 *          (`delegateToAppCli`: inside an app that installed its own `@stackra/cli`, that pinned copy runs the command
 *          line), else runs the command line through `runCli` with this process's streams; exits with the code.
 * Boundary: the only file with a side effect on import; nothing imports it. When this copy cannot find its own package
 *           folder (a broken install), the launcher step is skipped, so `--version` and every command still answer
 *           instead of failing with a stack trace.
 * Runtime: node
 * Governing contract: ADR 0083 (`@stackra/cli` is the `stackra` binary); ADR 0282 (decision 3); amendment
 *                     2026-12-04 item A45 (the global launcher installed once delegates to the app's pinned CLI).
 */
import { PROCESS_IO } from "#node/constants/process-io.constant";
import { findCliPackageRoot } from "#node/front-door/functions/find-cli-package-root.function";
import { delegateToAppCli } from "#node/front-door/functions/delegate-to-app-cli.function";
import { cliVersion } from "#node/functions/cli-version.function";
import { runCli } from "#node/functions/run-cli.function";

const args = process.argv.slice(2);
const selfRoot = findCliPackageRoot();
const delegated =
  selfRoot === undefined
    ? undefined
    : await delegateToAppCli(args, {
        cwd: process.cwd(),
        self: { root: selfRoot, version: cliVersion() },
        env: process.env,
        io: PROCESS_IO,
      });
process.exitCode = delegated ?? (await runCli(args, PROCESS_IO));
