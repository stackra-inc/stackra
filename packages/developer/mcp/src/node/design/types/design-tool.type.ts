/**
 * Stackra file contract:
 * Purpose: `DesignTool`, one design tool of the local MCP: its MCP name (`design_<subject>`, the kit's console command
 *          `design:<subject>` with `:` made `_`, as `toolsOf` names a command tool), its description, its zod input
 *          schema (checked before it runs, and served as JSON Schema in `tools/list`) and the function that answers
 *          from the design sources.
 * Boundary: type only. Every design tool only reads, so there is no read-only flag to set.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); STA-3660.
 */
import type { z } from "zod";

import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";

/** A design tool; `Schema` is the zod schema of its arguments. */
export type DesignTool<Schema extends z.ZodType = z.ZodType> = {
  /** The MCP tool name, such as `design_search`. */
  readonly name: string;
  /** What the tool answers, as `tools/list` shows it. */
  readonly description: string;
  /** The arguments: checked before `run`, and the tool's `inputSchema` as JSON Schema. */
  readonly input: Schema;
  /**
   * Answers one call from the sources. A missing or unreadable source throws `DesignSourceError`, which the server
   * turns into a failed document with the error's code. A method, so a tool of one schema is also a `DesignTool`.
   */
  // oxlint-disable-next-line typescript/method-signature-style -- a tool of one schema is listed where any tool is taken (`DESIGN_TOOLS`); `callDesignTool` only passes input its own schema parsed
  run(input: z.output<Schema>, sources: DesignSources): DesignDocument;
};
