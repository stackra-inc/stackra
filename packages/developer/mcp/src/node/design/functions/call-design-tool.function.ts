/**
 * Stackra file contract:
 * Purpose: `callDesignTool(tool, args, sources)`, one `tools/call` of a design tool as an MCP tool result: the
 *          arguments checked by the tool's schema, the tool run, and its document served as pretty JSON text and as
 *          `structuredContent`, with `isError` when the document is not `ok`. Bad arguments and a missing or invalid
 *          source are failed documents (`invalid-input`, `source-unavailable`, `source-invalid`), not protocol errors,
 *          as the stackra-design kit answered; anything else thrown is a JSON-RPC internal error (-32603).
 * Boundary: runs the tool only after its arguments pass; the tool reads, never writes.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); JSON-RPC 2.0 error codes; STA-3660.
 */
import { z } from "zod";

import { DesignSourceError } from "#node/design/errors/design-source.error";
import { designFailure } from "#node/design/functions/design-failure.function";
import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";
import type { DesignTool } from "#node/design/types/design-tool.type";
import { McpProtocolError } from "#node/errors/mcp-protocol.error";

/** A design tool's MCP tool result: the document as text and as structured content. */
type DesignToolResult = {
  content: { type: "text"; text: string }[];
  structuredContent: DesignDocument;
  isError: boolean;
};

/** A document as an MCP tool result. */
const resultOf = (document: DesignDocument): DesignToolResult => ({
  content: [{ type: "text", text: JSON.stringify(document, null, 2) }],
  structuredContent: document,
  isError: !document.ok,
});

/**
 * The tool result of one design tool call.
 *
 * @param tool - the design tool.
 * @param args - the call's `arguments`, possibly missing (checked as `{}`).
 * @param sources - the design sources.
 * @throws McpProtocolError (-32603) when the tool fails for a reason other than its input or a source.
 * @example
 * callDesignTool(DESIGN_TOOLS[1], { name: "Button" }, sources).isError; // false
 */
export function callDesignTool(
  tool: DesignTool,
  args: unknown,
  sources: DesignSources,
): DesignToolResult {
  const parsed = tool.input.safeParse(args ?? {});
  if (!parsed.success)
    return resultOf(
      designFailure("invalid-input", `${tool.name}: ${z.prettifyError(parsed.error)}`),
    );
  try {
    return resultOf(tool.run(parsed.data, sources));
  } catch (error) {
    if (error instanceof DesignSourceError)
      return resultOf(designFailure(error.code, error.message));
    throw new McpProtocolError(
      -32_603,
      `${tool.name} failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
