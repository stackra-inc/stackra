/**
 * Stackra file contract:
 * Purpose: `MCP_RUNTIME_TOOL_NAMES_CODEMOD`, 0.34.0: `stackra mcp`'s proxied engine tools are named `runtime_<name>` instead of
 *          `encore_<name>`.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset mcp-resources-and-prompts (44fe750).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** The proxied MCP tools are renamed runtime_*. */
export const MCP_RUNTIME_TOOL_NAMES_CODEMOD: UpgradeCodemod = {
  id: "mcp-runtime-tool-names",
  version: "0.34.0",
  title: "stackra mcp's proxied tools are runtime_<name>, no longer encore_<name>",
  note: "The engine's local tools that stackra mcp proxies are listed and called as runtime_<name> (encore_call_endpoint is runtime_call_endpoint, and every other encore_x is runtime_x). No alias is kept: encore_x is an unknown tool. An MCP client picks the new names up on its next connection; change any prompt, script or allow-list that names an encore_ tool.",
  source: "44fe750",
};
