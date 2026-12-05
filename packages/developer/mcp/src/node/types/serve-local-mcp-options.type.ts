/**
 * Stackra file contract:
 * Purpose: `ServeLocalMcpOptions`, what `serveLocalMcp` needs: the CLI's version and, all defaulted, the repository
 *          root, the stdio streams, the CLI runner, the engine's local tools server to proxy, the command tools, the
 *          agent documents its resources and prompts serve, and the UI catalogue folder its UI tools read.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); R-29; STA-2919 (`skills`); STA-3297 (`uiCatalogue`).
 */
import type { Readable, Writable } from "node:stream";

import type { AgentDocument } from "@stackra/skills";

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
   * The folder of the @stackra/ui component catalogue `ui_search` and `ui_describe` read, `null` for none; defaults
   * to the one `locateUiCatalogue(root)` finds, looked up on the first call (STA-3297).
   */
  readonly uiCatalogue?: string | null;
};
