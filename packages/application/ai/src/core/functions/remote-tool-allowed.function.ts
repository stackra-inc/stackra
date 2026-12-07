/**
 * Stackra file contract:
 * Purpose: `remoteToolAllowed`, whether a server row's allow-list grants a tool: an entry equal to the name, an entry
 *          `prefix*` whose prefix starts the name, or `*`.
 * Boundary: pure. Both `RemoteToolSource` drivers call it before anything else, so the grant holds the same way in a
 *           test and in production. Names are compared exactly (MCP tool names are case-sensitive); an empty name
 *           and an empty allow-list grant nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0100 (decision 4); wave-3 plan Q14; STA-3540 (the per-scope allow-list and tool grants).
 */
import type { RemoteToolServer } from "#contracts/types/remote-tool-server.type";

/**
 * True when `server.allowTools` grants tool `name`.
 *
 * @example
 * remoteToolAllowed({ key: "conn_1", url, allowTools: ["issues_*", "search"] }, "issues_create"); // true
 * remoteToolAllowed({ key: "conn_1", url, allowTools: ["search"] }, "delete_repo"); // false
 */
export function remoteToolAllowed(
  server: Pick<RemoteToolServer, "allowTools">,
  name: string,
): boolean {
  if (name === "") return false;
  return server.allowTools.some((entry) =>
    entry.endsWith("*") ? name.startsWith(entry.slice(0, -1)) : name === entry,
  );
}
