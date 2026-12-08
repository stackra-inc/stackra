#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: the `stackra-uptime` binary (package.json `bin`, built to `dist/uptime.mjs`): the CLI fallback that plans,
 *          lists and applies the Better Stack uptime monitors of the root runway in the working directory when the
 *          Better Stack MCP tools do not load (`runUptimeCommand`, STA-3706).
 * Boundary: the only file with a side effect on import; nothing imports it. Reads `runway.yaml` from the working
 *           directory and the token from the environment.
 * Runtime: node
 * Governing contract: ADR 0185 (decision 1); STA-3706.
 */
import { readRunway } from "@stackra/runway/node";

import { runUptimeCommand } from "#node/functions/run-uptime-command.function";

process.exitCode = await runUptimeCommand(process.argv.slice(2), {
  env: process.env,
  readRoot: () => readRunway("runway.yaml", "root"),
  out: (line) => process.stdout.write(`${line}\n`),
  err: (line) => process.stderr.write(`${line}\n`),
});
