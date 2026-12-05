/**
 * Stackra file contract:
 * Purpose: `OfferedToolDispatcherDriver`, the assistant's offered-only tools: a `ToolDispatcher` over the host's own that
 *          lists only the tools whose action key the effective configuration allows (`tools.allow`), and refuses a
 *          call to any other with `tool_not_offered`, so a model that names a tool it was never offered gets nothing.
 * Boundary: a decorator over the bound dispatcher: the action pipeline, permissions and approvals stay the inner
 *           dispatcher's. Keys compare without the `@<version>` suffix (`legal.letter.send@1` matches
 *           `legal.letter.send`). An empty allow-list offers nothing: tools are listed, never `*`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: built on `AgentRuntime`, offered-only tools); ADR 0100 (decision 3).
 */
import type { AnyClass } from "@stackra/container";
import { Driver } from "@stackra/container";

import { ToolCallOutcome } from "#contracts/enums/tool-call-outcome.enum";
import { ToolDispatcher } from "#contracts/ports/tool-dispatcher.port";
import type { AgentTool } from "#contracts/types/agent-tool.type";
import type { ToolCallContext } from "#contracts/types/tool-call-context.type";
import type { ToolCallResult } from "#contracts/types/tool-call-result.type";
import type { ToolListing } from "#contracts/types/tool-listing.type";
import type { OfferedToolsOptions } from "#server/types/offered-tools-options.type";

/** An action key without its `@<version>` suffix. */
const bare = (action: string): string => action.replace(/@\d+$/, "");

/**
 * Offers only the allowed tools.
 *
 * @example
 * const dispatcher = new OfferedToolDispatcherDriver(pipelineDispatcher, { allow: config.server.tools.allow });
 * const runtime = new AgentRuntime(conversations, runs, dispatcher, models, ...);
 */
export class OfferedToolDispatcherDriver extends Driver(ToolDispatcher) {
  /** The host's dispatcher. */
  private readonly inner: ToolDispatcher;

  /** The allowed action keys, without versions. */
  private readonly allowed: ReadonlySet<string>;

  /**
   * @param inner - the host's dispatcher (the action pipeline).
   * @param options - the action keys the configuration allows (`tools.allow`).
   */
  constructor(inner: ToolDispatcher, options: OfferedToolsOptions) {
    super();
    this.inner = inner;
    this.allowed = new Set(options.allow.map(bare));
  }

  /** Implements `ToolDispatcher.tools`: the inner listing, narrowed to the allowed keys. */
  async tools(types: readonly AnyClass[], listing: ToolListing): Promise<readonly AgentTool[]> {
    const listed = await this.inner.tools(types, listing);
    return listed.filter((each) => this.allowed.has(bare(each.action)));
  }

  /** Implements `ToolDispatcher.call`: refuses a tool that is not allowed, else the inner call. */
  async call(tool: AgentTool, input: unknown, ctx: ToolCallContext): Promise<ToolCallResult> {
    if (!this.allowed.has(bare(tool.action)))
      return { outcome: ToolCallOutcome.Refused, code: "tool_not_offered" };
    return this.inner.call(tool, input, ctx);
  }
}
