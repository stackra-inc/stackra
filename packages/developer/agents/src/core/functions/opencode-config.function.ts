/**
 * Stackra file contract:
 * Purpose: `opencodeConfig(servers)`, the `opencode.json` `stackra agents setup --target opencode` writes in a project
 *          that has none: OpenCode's schema, `AGENTS.md` as the instructions (the one file of project facts, ADR 0282
 *          decision 9) and one `mcp` entry per `.mcp.yaml` server: a `command` server as `type: local` with the
 *          command and its args as one list and its env as `environment`, a `url` server as `type: remote` with its
 *          `headers`. No model and no permissions are written: those are the project's (or the sandbox's) choice.
 * Boundary: pure; deterministic (servers sorted by name). Values are copied as they are: an `$VAR` placeholder is
 *           never resolved, so no secret value reaches the file (ADR 0173).
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0173; STA-3624.
 */

/** OpenCode's config schema. */
const SCHEMA = "https://opencode.ai/config.json";

/** A string map from a `.mcp.yaml` value, or undefined when it is not a non-empty map. */
const stringMap = (value: unknown): Record<string, string> | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(value as Record<string, unknown>).map(
    ([key, item]): [string, string] => [key, String(item)],
  );
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
};

/**
 * The file's text.
 *
 * @param servers - `.mcp.yaml`'s `mcpServers` map, checked by the caller (each has a string `command` or `url`), or
 *                  undefined when the project has no `.mcp.yaml`.
 * @returns the JSON, two-space indented, with a final newline.
 * @example
 * opencodeConfig({ stackra: { command: "pnpm", args: ["exec", "stackra", "mcp"] } });
 * // { "$schema": …, "instructions": ["AGENTS.md"], "mcp": { "stackra": { "type": "local", "command": ["pnpm", …] } } }
 */
export function opencodeConfig(
  servers: Readonly<Record<string, Readonly<Record<string, unknown>>>> | undefined,
): string {
  const mcp: Record<string, Record<string, unknown>> = {};
  for (const name of Object.keys(servers ?? {}).toSorted()) {
    const server = servers?.[name] ?? {};
    if (typeof server.url === "string") {
      const headers = stringMap(server.headers);
      mcp[name] = {
        type: "remote",
        url: server.url,
        ...(headers === undefined ? {} : { headers }),
        enabled: true,
      };
    } else if (typeof server.command === "string") {
      const args = Array.isArray(server.args) ? server.args.map(String) : [];
      const environment = stringMap(server.env);
      mcp[name] = {
        type: "local",
        command: [server.command, ...args],
        ...(environment === undefined ? {} : { environment }),
        enabled: true,
      };
    }
  }
  const config = {
    $schema: SCHEMA,
    instructions: ["AGENTS.md"],
    ...(Object.keys(mcp).length > 0 ? { mcp } : {}),
  };
  return `${JSON.stringify(config, null, 2)}\n`;
}
