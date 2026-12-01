/**
 * Stackra file contract:
 * Purpose: `AgentsCheckCommand`, `stackra agents check` (`agents:check`): fails when the files `stackra agents sync`
 *          writes drifted from `.agents/` (or `.mcp.json` from `.mcp.yaml`), when one was hand-written, or when a
 *          source is broken. Each is a failed checklist row (the findings are the `--json` data) and exits 1.
 * Boundary: reads only (`syncAgents` with `check`); `stackra agents sync` repairs drift.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 10 and enforcement: `stackra agents check` fails on drift); ADR 0506;
 *                     STA-1966; STA-2941.
 */
import { Command, type CommandIo } from "@stackra/console";

import { syncAgents } from "@stackra/agents/node";

import { reportFindings } from "#node/functions/report-findings.function";

/** Fails when the generated agent files drifted from `.agents/`. */
export class AgentsCheckCommand extends Command({
  name: "agents:check",
  description: "Fail when the generated agent files drifted from .agents/ or .mcp.yaml",
  bin: true,
}) {
  /** Compares every generated file with what `.agents/` renders to, in the working directory. */
  handle(io: CommandIo): number {
    const result = syncAgents(io.cwd, { check: true });
    const findings = [
      ...result.broken.map((text) => ({ dir: "", text: `broken: ${text}` })),
      ...result.conflict.map((text) => ({ dir: "", text: `conflict: ${text}` })),
      ...result.drift.map((text) => ({ dir: "", text: `${text}; run \`stackra agents sync\`` })),
    ];
    return reportFindings(io, findings, "the agent files match .agents/");
  }
}
