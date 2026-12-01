/**
 * Stackra file contract:
 * Purpose: `codexConfig(servers)`, the project's `.codex/config.toml` for the Codex CLI: one `[mcp_servers.<name>]`
 *          table per `.mcp.yaml` server (a command with its args and env names, or a streamable HTTP url), under a
 *          generated header.
 * Boundary: pure; deterministic. Values are TOML basic strings; an `$VAR` placeholder is written as it is, never
 *           resolved (no secret value reaches the file, ADR 0173).
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0173; STA-2941.
 */
import { GENERATED_BY } from "#core/constants/generated-by.constant";

/** A TOML basic string. */
const str = (s: string): string => JSON.stringify(s);

/** A TOML bare or quoted key. */
const key = (k: string): string => (/^[A-Za-z0-9_-]+$/.test(k) ? k : str(k));

/**
 * The file's text.
 *
 * @param servers - `.mcp.yaml`'s `mcpServers` map, checked by the caller.
 * @returns the TOML.
 * @example
 * codexConfig({ linear: { type: "http", url: "https://mcp.linear.app/mcp" } }); // "# Generated …\n[mcp_servers.linear]\n…"
 */
export function codexConfig(
  servers: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): string {
  const out = [`# Generated from .mcp.yaml by ${GENERATED_BY}: edit .mcp.yaml, not this file.`];
  for (const name of Object.keys(servers).toSorted()) {
    const s = servers[name] ?? {};
    out.push("", `[mcp_servers.${key(name)}]`);
    if (typeof s.url === "string") out.push(`url = ${str(s.url)}`);
    if (typeof s.command === "string") out.push(`command = ${str(s.command)}`);
    if (Array.isArray(s.args)) out.push(`args = [${s.args.map((a) => str(String(a))).join(", ")}]`);
    if (s.env && typeof s.env === "object" && !Array.isArray(s.env)) {
      const env = Object.entries(s.env as Record<string, unknown>);
      if (env.length > 0)
        out.push(`env = { ${env.map(([k, v]) => `${key(k)} = ${str(String(v))}`).join(", ")} }`);
    }
  }
  return `${out.join("\n")}\n`;
}
