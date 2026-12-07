/**
 * Stackra file contract:
 * Purpose: `ServeLocalMcpOptions`, what `serveLocalMcp` needs: the CLI's version and, all defaulted, the repository
 *          root, the stdio streams, the CLI runner, the engine's local tools server to proxy, the host's own tools,
 *          the kinds the `new` tool takes, the design sources the `design_*` tools read, the environment, the agent
 *          documents its resources and prompts serve and the signal that stops the server.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); R-29; STA-2873; STA-2919 (`skills`); STA-3659 (`newKinds`); STA-3660
 *                     (`design`).
 */
import type { Readable, Writable } from "node:stream";

import type { AgentDocument } from "@stackra/skills";

import type { DesignSources } from "#node/design/types/design-sources.type";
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
   * Tools from the host's command definitions (`toolsOf` of `@stackra/console`), served with the command's own schema
   * and handler; one named like a built-in tool replaces it.
   */
  readonly tools?: readonly LocalTool[];

  /**
   * Every kind `stackra new` takes (`@stackra/cli` passes `newKinds()`, read from its own usage, `app:console` and the
   * feature kinds included). The `new` tool's `kind` is then an enum of exactly these, listed in its `inputSchema`.
   * Absent or empty, `kind` is any value that is not a flag, and the CLI refuses an unknown kind when it runs.
   */
  readonly newKinds?: readonly string[];

  /**
   * What the `design_*` tools read (the components contract, icons, theme variables and hard rules); `null` serves no
   * design tool. Defaults to `nodeDesignSources({ cwd: root })`, which finds the installed `@stackra/ui` and
   * `@stackra/tokens` and the `stackra-ui` skill from the root, lazily, on the first call that needs each.
   */
  readonly design?: DesignSources | null;

  /**
   * The agent documents the resources and prompts serve (rules and skills; other kinds are ignored); defaults to the
   * open conventions `@stackra/skills` ships (`loadSkillSet()`), read on the first resource or prompt request.
   */
  readonly skills?: readonly AgentDocument[];

  /**
   * Stops the server: aborting closes `input`, which ends the connection as a disconnecting client does, so the
   * server resolves and closes the engine tools proxy. A client stops a stdio server with SIGTERM, and a server that
   * keeps reading standard input outlives it.
   */
  readonly signal?: AbortSignal;

  /** The environment; `STACKRA_ENVIRONMENT` decides whether writes are refused. Defaults to the process's. */
  readonly env?: Readonly<Record<string, string | undefined>>;
};
