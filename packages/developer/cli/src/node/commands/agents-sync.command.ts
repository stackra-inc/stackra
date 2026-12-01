/**
 * Stackra file contract:
 * Purpose: `AgentsSyncCommand`, `stackra agents sync`: writes every AI tool's files from the one source, `.agents/`
 *          (`syncAgents` of @stackra/agents): `.claude/` and `.opencode/` agents and links, the reviewer list, `CLAUDE.md`,
 *          `.mcp.json` from `.mcp.yaml`, and Cursor and Codex files where their folders exist. A project with no
 *          `.agents/` gets `.mcp.json` only. A conflict (a hand-written file where a generated one belongs) or a broken
 *          source fails with 1; the `--json` data is what was written, linked and pruned.
 * Boundary: writes only generated files and links, never a user-level file (that is `agents setup`).
 * Runtime: node
 * Governing contract: ADR 0282 (decisions 9 and 10, as amended by STA-2941: sync writes every tool's project files
 *                     from `.agents/`); ADR 0506; STA-1966; STA-2941.
 */
import { Command, type CommandIo } from "@stackra/console";

import { syncAgents } from "@stackra/agents/node";

import { reportFindings } from "#node/functions/report-findings.function";

/** Writes the project's generated agent files. */
export class AgentsSyncCommand extends Command({
  name: "agents:sync",
  description: "Write every AI tool's files from .agents/ (and .mcp.json from .mcp.yaml)",
  bin: true,
}) {
  /** Projects `.agents/`; returns the exit code. */
  handle(io: CommandIo): number {
    const result = syncAgents(io.cwd);
    const changed = [...result.written, ...result.linked, ...result.pruned];
    if (!io.json) for (const file of changed) io.output.info(file);
    const findings = [
      ...result.broken.map((text) => ({ dir: "", text: `broken: ${text}` })),
      ...result.conflict.map((text) => ({ dir: "", text: `conflict: ${text}` })),
    ];
    if (io.json) {
      io.output.json({
        written: result.written,
        linked: result.linked,
        pruned: result.pruned,
        findings,
      });
      return findings.length > 0 ? 1 : 0;
    }
    return reportFindings(
      io,
      findings,
      changed.length > 0 ? `wrote ${changed.length} file(s)` : "the agent files are up to date",
    );
  }
}
