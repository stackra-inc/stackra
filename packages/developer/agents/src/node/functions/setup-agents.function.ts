/**
 * Stackra file contract:
 * Purpose: `setupAgents(root, targets)`, `stackra agents setup --target <tool>`: prepares a project for the named AI
 *          tools without asking anything, then projects `.agents/` into them. For each tool of `AGENT_SETUP_TARGETS`
 *          it makes the tool's folder (the switch `stackra agents sync` reads), writes each seed file the tool needs
 *          that sync does not render (Cursor's `.cursor/mcp.json`; OpenCode's `opencode.json` and the guard plugin),
 *          and then runs `syncAgents` once, so the tool's agents, rules, links, guard and MCP config are written in
 *          the same call. Running it again changes nothing.
 * Boundary: writes only inside `root`, never a user-level file and never through a symbolic link. A seed file is
 *           written once: when it, or a file that does its job (`opencode.jsonc`; a plugin that already runs the
 *           guard), is there, it is kept as it is and listed in `kept`. A folder that is a link, or a file where the
 *           folder belongs, is a conflict and that tool is skipped. An invalid `.mcp.yaml` is broken and no MCP seed is
 *           written. Everything sync then does follows sync's own rules (a hand-written file is never overwritten).
 * Runtime: node
 * Governing contract: ADR 0282 (decisions 9 and 10, as amended by STA-2941: the project files are written from
 *                     `.agents/` where the tool's folder exists); ADR 0293 (every assistant runs the guard);
 *                     ADR 0173 (no secret value in a written file); STA-3624 (a non-interactive setup for sandboxes).
 */
import { copyFileSync, lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { AGENT_SETUP_TARGETS } from "#core/constants/agent-setup-targets.constant";
import { cursorMcpConfig } from "#core/functions/cursor-mcp-config.function";
import { opencodeConfig } from "#core/functions/opencode-config.function";
import type { AgentProjection } from "#core/types/agent-projection.type";
import type { AgentSetup } from "#core/types/agent-setup.type";
import type { AgentSetupSeed } from "#core/types/agent-setup-seed.type";
import type { AgentSetupTarget } from "#core/types/agent-setup-target.type";
import type { AgentSetupTargetSpec } from "#core/types/agent-setup-target-spec.type";
import type { McpServers } from "#core/types/mcp-servers.type";
import { checkOpenCodeGuard } from "#node/functions/check-opencode-guard.function";
import { kitAssetPath } from "#node/functions/kit-asset-path.function";
import { readMcpServers } from "#node/functions/read-mcp-servers.function";
import { syncAgents } from "#node/functions/sync-agents.function";

/** The kit asset the OpenCode guard plugin is copied from. */
const GUARD_PLUGIN_ASSET = "opencode/guard-plugin.mjs";

/** What is at `path`: nothing, a link, a folder or a file. */
const kindOf = (path: string): "none" | "link" | "dir" | "file" => {
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return "link";
    return stat.isDirectory() ? "dir" : "file";
  } catch {
    return "none";
  }
};

/** Whether some ancestor of `rel` under `root` (or `rel` itself) is a symbolic link. */
const linkOnPath = (root: string, rel: string): string | undefined => {
  const parts = rel.split("/");
  for (let index = 1; index <= parts.length; index += 1) {
    const prefix = parts.slice(0, index).join("/");
    if (kindOf(join(root, prefix)) === "link") return prefix;
  }
  return undefined;
};

/** Whether an OpenCode plugin in `root` already runs the agent guard (`checkOpenCodeGuard` finds no drift). */
const guardPluginWired = (root: string): boolean => {
  const probe: AgentProjection = {
    written: [],
    linked: [],
    pruned: [],
    ok: 0,
    drift: [],
    conflict: [],
    broken: [],
  };
  checkOpenCodeGuard(root, probe);
  return probe.drift.length === 0;
};

/**
 * Why `seed` is not written in `root`, or undefined when it should be.
 *
 * @param root - the repository's root.
 * @param seed - the seed file.
 * @param mcp - the project's checked `.mcp.yaml`, undefined without one.
 */
const keptBecause = (
  root: string,
  seed: AgentSetupSeed,
  mcp: McpServers | undefined,
): string | undefined => {
  const there = [seed.path, ...seed.satisfiedBy].find(
    (path) => kindOf(join(root, path)) !== "none",
  );
  if (there === seed.path) return "already there; setup never overwrites it";
  if (there !== undefined) return `${there} is there and does its job`;
  if (seed.needsMcp && mcp === undefined) return "no .mcp.yaml, so no MCP server to list";
  if (seed.kind === "opencode-guard-plugin" && guardPluginWired(root))
    return "an OpenCode plugin already runs .agents/hooks/guard.mjs";
  return undefined;
};

/**
 * Writes one seed file.
 *
 * @param path - its absolute path.
 * @param seed - the seed.
 * @param mcp - the project's checked `.mcp.yaml`, undefined without one.
 */
const writeSeed = (path: string, seed: AgentSetupSeed, mcp: McpServers | undefined): void => {
  mkdirSync(dirname(path), { recursive: true });
  if (seed.kind === "opencode-guard-plugin") copyFileSync(kitAssetPath(GUARD_PLUGIN_ASSET), path);
  else if (seed.kind === "opencode-config") writeFileSync(path, opencodeConfig(mcp?.servers));
  else writeFileSync(path, cursorMcpConfig(mcp?.servers ?? {}));
};

/**
 * Prepares `root` for each tool in `targets`, then runs `stackra agents sync` once.
 *
 * @param root - the repository's root.
 * @param targets - the tools to prepare; duplicates are ignored and the order is `AGENT_SETUP_TARGETS`'s.
 * @returns the folders made, the seeds written and kept, conflicts and broken sources, and sync's projection.
 * @example
 * const setup = setupAgents("/app", ["opencode", "cursor"]);
 * setup.created; // [".opencode", ".cursor"]
 * setup.seeded; // ["opencode.json", ".opencode/plugins/guard/index.mjs", ".cursor/mcp.json"]
 */
export function setupAgents(root: string, targets: readonly AgentSetupTarget[]): AgentSetup {
  const wanted = new Set(targets);
  const chosen = (Object.keys(AGENT_SETUP_TARGETS) as AgentSetupTarget[]).filter((target) =>
    wanted.has(target),
  );
  const created: string[] = [];
  const seeded: string[] = [];
  const kept: string[] = [];
  const conflict: string[] = [];
  const broken: string[] = [];
  const read = readMcpServers(root);
  if (typeof read === "string") broken.push(read);
  const mcp = typeof read === "string" ? undefined : read;

  for (const target of chosen) {
    const spec: AgentSetupTargetSpec = AGENT_SETUP_TARGETS[target];
    const folder = join(root, spec.folder);
    const kind = kindOf(folder);
    if (kind === "link" || kind === "file") {
      conflict.push(
        `${spec.folder}: ${kind === "link" ? "a symbolic link" : "a file"} where ${spec.label}'s folder belongs; setup writes nothing for ${target}`,
      );
      continue;
    }
    if (kind === "none") {
      mkdirSync(folder, { recursive: true });
      created.push(spec.folder);
    }
    for (const seed of spec.seeds) {
      const linked = linkOnPath(root, seed.path);
      if (linked !== undefined) {
        conflict.push(
          `${seed.path}: ${linked} is a symbolic link; setup writes nothing through it`,
        );
        continue;
      }
      // An invalid `.mcp.yaml` is already reported as broken; an MCP seed made from it would hide that.
      if (typeof read === "string" && seed.kind !== "opencode-guard-plugin") {
        kept.push(`${seed.path}: not written while .mcp.yaml is broken`);
        continue;
      }
      const why = keptBecause(root, seed, mcp);
      if (why !== undefined) {
        kept.push(`${seed.path}: ${why}`);
        continue;
      }
      writeSeed(join(root, seed.path), seed, mcp);
      seeded.push(seed.path);
    }
  }

  return {
    targets: chosen,
    created,
    seeded,
    kept,
    conflict,
    broken,
    projection: syncAgents(root),
  };
}
