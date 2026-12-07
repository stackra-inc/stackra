/**
 * Stackra file contract:
 * Purpose: `AgentSetup`, what one `setupAgents` run did: the tools prepared, the folders it made, the seed files it
 *          wrote, the seed files it left alone (already there, or their job already done) with the reason, the
 *          conflicts and broken sources it found, and the `stackra agents sync` projection that followed.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10, as amended by STA-2941); STA-3624.
 */
import type { AgentProjection } from "#core/types/agent-projection.type";
import type { AgentSetupTarget } from "#core/types/agent-setup-target.type";

/** The outcome of one `agents setup` run. */
export type AgentSetup = {
  /** The tools prepared, in the order `AGENT_SETUP_TARGETS` lists them, each once. */
  readonly targets: readonly AgentSetupTarget[];

  /** Repository-relative folders made (a folder already there is not listed). */
  readonly created: string[];

  /** Repository-relative seed files written. */
  readonly seeded: string[];

  /** Seed files not written, each `path: why` (already there, or another file does its job). */
  readonly kept: string[];

  /** Paths setup refused to write through or over (a symbolic link, a file where a folder belongs). */
  readonly conflict: string[];

  /** Sources that cannot be read (an invalid `.mcp.yaml`). */
  readonly broken: string[];

  /** What the `stackra agents sync` run after the setup wrote, and what it found. */
  readonly projection: AgentProjection;
};
