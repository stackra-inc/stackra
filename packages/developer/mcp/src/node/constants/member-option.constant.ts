/**
 * Stackra file contract:
 * Purpose: `MEMBER_OPTION`, the `@Option` of a local MCP tool's `member` field: the member a tool runs in or reads,
 *          by its key, package name or folder, every member when absent. One description for every tool that takes it.
 * Boundary: data only; `resolveToolMember` reads the value.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); ADR 0294 (rule R10); STA-2873.
 */

/** The options of a tool's `member` field. */
export const MEMBER_OPTION = {
  /** What the option's help and the tool's input schema say about it. */
  description: "A member: its key (`commerce`), package name or folder; every member when absent",
} as const;
