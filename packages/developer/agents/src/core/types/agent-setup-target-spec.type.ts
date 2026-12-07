/**
 * Stackra file contract:
 * Purpose: `AgentSetupTargetSpec`, what `stackra agents setup --target <tool>` does for one tool: the folder whose
 *          presence tells `stackra agents sync` to project that tool, the seed files the tool needs beyond what sync
 *          renders, and the words the command and docs use for it.
 * Boundary: type only; the values live in `AGENT_SETUP_TARGETS`.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10, as amended by STA-2941); STA-3624.
 */
import type { AgentSetupSeed } from "#core/types/agent-setup-seed.type";

/** One tool `agents setup` prepares. */
export type AgentSetupTargetSpec = {
  /** The tool's name, for output and docs. */
  readonly label: string;

  /** The folder made in the project: `stackra agents sync` projects the tool only where it exists. */
  readonly folder: string;

  /** The files the tool needs beyond what sync renders, in the order written. */
  readonly seeds: readonly AgentSetupSeed[];

  /** One line on what sync then writes for this tool, for the command's output and docs. */
  readonly syncs: string;
};
