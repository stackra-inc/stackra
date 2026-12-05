/**
 * Stackra file contract:
 * Purpose: `ServeLocalMcpOptions`, what `serveLocalMcp` needs: the CLI's version and, all defaulted, the repository
 *          root, the stdio streams, the CLI runner, the engine's local tools server to proxy, the command tools, the
 *          agent documents its resources and prompts serve, gen's published refusal catalogue, and for the
 *          generators gen's table naming and how gen runs over one member.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); R-29; STA-2919 (`skills`); STA-3294 question 8 (`refusals`) and
 *                     question 7 (`tableName`, `gen`).
 */
import type { Readable, Writable } from "node:stream";

import type { AgentDocument } from "@stackra/skills";

import type { CommandOutcome } from "#node/types/command-outcome.type";
import type { LocalRefusal } from "#node/types/local-refusal.type";
import type { LocalTool } from "#node/types/local-tool.type";
import type { McpPeer } from "#node/types/mcp-peer.type";
import type { StackraRunner } from "#node/types/stackra-runner.type";

/** Options of `serveLocalMcp`. */
export type ServeLocalMcpOptions = {
  /** The version the server reports; `@stackra/cli` passes its own. */
  readonly version: string;
  /** The repository root; defaults to the working directory. */
  readonly root?: string;
  /** Where requests arrive; defaults to standard input. */
  readonly input?: Readable;
  /** Where answers go; defaults to standard output. */
  readonly output?: Writable;
  /** Runs `stackra` commands; defaults to spawning the `stackra` binary in `root`. */
  readonly run?: StackraRunner;
  /**
   * The local engine tools server to proxy, `null` for none; defaults to the one `openEncoreMcp` starts in the folder
   * that holds the app file `stackra gen` wrote, with the id that file names.
   */
  readonly encore?: McpPeer | null;

  /**
   * Tools from CLI command definitions (`toolsOf` of `@stackra/console`), served with the command's own schema and
   * handler; one named like a built-in tool replaces it.
   */
  readonly tools?: readonly LocalTool[];

  /**
   * The agent documents the resources and prompts serve (rules and skills; other kinds are ignored); defaults to the
   * open conventions `@stackra/skills` ships (`loadSkillSet()`), read on the first resource or prompt request.
   */
  readonly skills?: readonly AgentDocument[];

  /**
   * Gen's published refusal catalogue (`refusalDocument().refusals` of `@stackra/gen`), served offline by the
   * `refusal_explain` tool and the `stackra://refusals` resources. `@stackra/cli` passes it, so this package needs no
   * compiler dependency; without it the tool answers that the catalogue is not loaded and the resources are not listed.
   */
  readonly refusals?: readonly LocalRefusal[];

  /**
   * Gen's `tableName` (`@stackra/gen`), which `generate_model` uses to name the table its migration creates and the
   * action and query generators use for the route in their doc line. `@stackra/cli` passes it; without it
   * `generate_model` refuses (`table_name_unavailable`).
   */
  readonly tableName?: (module: string, className: string) => string;

  /**
   * Runs `stackra gen` over one member after a generator wrote into it; `@stackra/cli` runs gen in-process. Defaults
   * to spawning the `stackra` binary in the member's folder.
   */
  readonly gen?: (memberRoot: string) => Promise<CommandOutcome>;
};
