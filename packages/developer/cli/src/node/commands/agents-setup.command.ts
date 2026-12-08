/**
 * Stackra file contract:
 * Purpose: `AgentsSetupCommand`, `stackra agents setup --target <tool>` (`agents:setup`): prepares the project in the
 *          working directory for one or more AI tools (`claude-code`, `opencode`, `cursor`, `codex`; repeat the flag
 *          for more than one; any other value is a usage error) and writes their agent files in the same call (`setupAgents` of @stackra/agents: the
 *          tool's folder, the seed files sync does not render, then `stackra agents sync`). It never asks: in a
 *          terminal with no `--target` it offers the tools as a multi-select, and without a terminal (CI, a sandbox,
 *          `--no-interaction`, `--json`) a missing `--target` is a usage error (exit 2) naming the flag, so an agent
 *          or a script never waits on a question. A conflict, a broken source, or drift the sync that just ran could
 *          not fix (no OpenCode plugin runs the guard, `disableAllHooks` in a Claude Code settings file: the tool is
 *          set up but unguarded, ADR 0293) exits 1; the `--json` data is what was made, written, kept and synced.
 * Boundary: writes only inside the working directory, never a user-level file (the user-level install of ADR 0282
 *           decision 6 is not this command's yet). What it writes per tool is `AGENT_SETUP_TARGETS` (configuration).
 * Runtime: node
 * Governing contract: ADR 0282 (decisions 3, 9 and 10, as amended by STA-2941: sync writes each tool's project files
 *                     where its folder exists); ADR 0506; STA-1730 spec FR-023 (no prompt without a terminal);
 *                     STA-3624 (a non-interactive `agents setup` for agents' sandboxes).
 */
import { AGENT_SETUP_TARGETS, type AgentSetupTarget } from "@stackra/agents";
import { setupAgents } from "@stackra/agents/node";
import { Command, Option, UsageError, type CommandIo } from "@stackra/console";
import { List } from "@stackra/validation";

import { reportFindings } from "#node/functions/report-findings.function";

/** The tool ids `--target` takes, in the table's order. */
const TARGETS = Object.keys(AGENT_SETUP_TARGETS) as AgentSetupTarget[];

/** Prepares the project for AI tools and writes their agent files. */
export class AgentsSetupCommand extends Command({
  name: "agents:setup",
  description:
    "Set the project up for AI tools (claude-code, opencode, cursor, codex) and write their agent files; never asks",
  bin: true,
  examples: [
    "stackra agents setup --target opencode",
    "stackra agents setup --target claude-code --target cursor --json",
  ],
}) {
  /** The tools to set up. */
  @Option({
    description: `The AI tool to set up: ${TARGETS.join(", ")}; repeat it for more (required without a terminal)`,
    choices: TARGETS,
    prompt: "Which AI tools should this project be set up for?",
  })
  @List
  target: string[] = [];

  /** Sets the tools up, syncs, and returns the exit code. */
  handle(io: CommandIo): number {
    // Each value is already one of the choices (the console refuses any other with exit 2 before this runs).
    const targets = [...new Set(this.target)] as AgentSetupTarget[];
    // A run without a terminal takes the multi-select's default, none: that is a usage error, never a silent no-op.
    if (targets.length === 0)
      throw new UsageError(
        "agents setup needs at least one --target",
        `Pass --target ${TARGETS.join("|")} (repeat it for more than one)`,
      );

    const setup = setupAgents(io.cwd, targets);
    const { projection } = setup;
    // Setup and sync each read `.mcp.yaml`, so a broken one is reported by both: the same line is listed once.
    const findings = [
      ...new Set([
        ...setup.conflict.map((text) => `conflict: ${text}`),
        ...setup.broken.map((text) => `broken: ${text}`),
        ...projection.broken.map((text) => `broken: ${text}`),
        ...projection.conflict.map((text) => `conflict: ${text}`),
        // Sync has just written everything it can, so any drift left is one it cannot fix: an OpenCode plugin
        // folder whose own `guard/index.mjs` setup kept does not run the guard, or hooks switched off. The tool would
        // run unguarded (ADR 0293), so that is a failure here, never a silent success.
        ...projection.drift.map((text) => `drift: ${text}`),
      ]),
    ].map((text) => ({ dir: "", text }));
    if (io.json) {
      io.output.json({
        targets: setup.targets,
        created: setup.created,
        seeded: setup.seeded,
        kept: setup.kept,
        written: projection.written,
        linked: projection.linked,
        pruned: projection.pruned,
        findings,
      });
      return findings.length > 0 ? 1 : 0;
    }
    for (const target of setup.targets) {
      const spec = AGENT_SETUP_TARGETS[target];
      io.output.info(`${spec.label} (${spec.folder}): ${spec.syncs}`);
    }
    for (const file of [
      ...setup.created.map((folder) => `${folder}/`),
      ...setup.seeded,
      ...projection.written,
      ...projection.linked,
      ...projection.pruned,
    ])
      io.output.info(file);
    for (const line of setup.kept) io.output.info(`kept ${line}`);
    return reportFindings(
      io,
      findings,
      `set up ${setup.targets.join(", ")}; run \`stackra agents check\` to confirm the files stay in step`,
    );
  }
}
