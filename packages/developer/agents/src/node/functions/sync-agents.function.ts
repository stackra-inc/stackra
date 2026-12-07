/**
 * Stackra file contract:
 * Purpose: `syncAgents(root, options)`, `stackra agents sync` / `check`: writes every AI tool's files from the one
 *          source, `.agents/`. Agents (`.agents/agents/<id>.md`) become each assistant's own dialect, the model from the
 *          agent's `tier` and `.agents/models.yaml` (Claude Code in `.claude/agents/`, OpenCode in `.opencode/agents/`);
 *          skills, hooks and templates are linked entry by entry; `.agents/hooks/_reviewer-agents.mjs` lists the
 *          `reviewer: true` agents; `CLAUDE.md` imports `AGENTS.md` (a `CLAUDE.md` that only imports it, as the starter's
 *          documented one does, is accepted as it is: `importsOnlyAgentsMd`, STA-3462); `.mcp.json` is rendered from
 *          `.mcp.yaml`; and,
 *          when their folders exist, Cursor's `.cursor/rules/<rule>.mdc` from `.agents/rules/` and Codex's
 *          `.codex/config.toml` from `.mcp.yaml`. Every generated file carries a marker naming its source.
 *          Where an assistant is set up (`.claude/`, or OpenCode's `.opencode/`, `opencode.json` or `opencode.jsonc`),
 *          it also delivers the agent guard to `.agents/hooks/guard.mjs` (`deliverGuard`); for Claude Code it holds
 *          `.claude/settings.json` to the kit's floor of deny and ask rules and the guard's hook (`applySettingsFloor`,
 *          which only adds), and for OpenCode it reports when no plugin runs the guard (`checkOpenCodeGuard`).
 *          A symbolic link at `.claude/`, `.opencode/`, `.agents/` or `.agents/hooks/` is a conflict, and nothing is
 *          written through it (`refuseLinks`).
 * Boundary: writes only the files and links it generates; a real file in their place that it did not generate is a
 *           conflict and is never overwritten. With `check` it writes nothing and reports drift (a missing `.mcp.json`
 *           is not drift: it is gitignored). An assistant is projected only when its folder exists. An invalid agent or
 *           models file is broken, never skipped.
 * Runtime: node
 * Governing contract: ADR 0282 (decisions 9 and 10); STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0);
 *                     ADR 0293 and loop 1 step 6 (STA-3268: the guard reaches an app through agents sync, which never
 *                     loosens its permission lists; review findings M2 and M5).
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";

import { parse } from "yaml";

import { AGENT_ASSISTANTS } from "#core/constants/agent-assistants.constant";
import { CLAUDE_MD } from "#core/constants/claude-md.constant";
import { agentOf } from "#core/functions/agent-of.function";
import { codexConfig } from "#core/functions/codex-config.function";
import { cursorRule } from "#core/functions/cursor-rule.function";
import { importsOnlyAgentsMd } from "#core/functions/imports-only-agents-md.function";
import { modelMapOf } from "#core/functions/model-map-of.function";
import { projectsTo } from "#core/functions/projects-to.function";
import { renderAgent } from "#core/functions/render-agent.function";
import { reviewerModule } from "#core/functions/reviewer-module.function";
import type { AgentSource } from "#core/types/agent-source.type";
import type { ModelMap } from "#core/types/model-map.type";
import type { AgentProjection } from "#core/types/agent-projection.type";
import { applySettingsFloor } from "#node/functions/apply-settings-floor.function";
import { checkOpenCodeGuard } from "#node/functions/check-opencode-guard.function";
import { deliverGuard } from "#node/functions/deliver-guard.function";
import { refuseLinks } from "#node/functions/refuse-links.function";

/** Where every source lives. */
const SOURCE = ".agents";

/** The kinds that are the same bytes for every assistant, so linked. */
const LINKED = ["skills", "hooks", "templates"] as const;

/** Whether `path` is a symbolic link. */
const isLink = (path: string): boolean => {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
};

/** Entries under `.agents/<kind>/`, dotfiles and the README left out, sorted. */
const entriesOf = (root: string, kind: string): string[] => {
  const dir = join(root, SOURCE, kind);
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((name) => !name.startsWith(".") && name.toLowerCase() !== "readme.md")
        .toSorted()
    : [];
};

/** `.agents/models.yaml` checked; undefined when absent, a string when invalid. */
const modelsOf = (root: string): ModelMap | string | undefined => {
  const file = join(root, SOURCE, "models.yaml");
  if (!existsSync(file)) return undefined;
  let data: unknown;
  try {
    data = parse(readFileSync(file, "utf8")) as unknown;
  } catch (error) {
    return `${SOURCE}/models.yaml: ${(error as Error).message}`;
  }
  const map = modelMapOf(data);
  return typeof map === "string" ? `${SOURCE}/models.yaml: ${map}` : map;
};

/** `.mcp.yaml`'s servers, checked; undefined when absent, a string when invalid. */
const mcpOf = (
  root: string,
): { config: unknown; servers: Record<string, Record<string, unknown>> } | string | undefined => {
  const source = join(root, ".mcp.yaml");
  if (!existsSync(source)) return undefined;
  let config: { mcpServers?: unknown } | undefined;
  try {
    config = parse(readFileSync(source, "utf8")) as { mcpServers?: unknown } | undefined;
  } catch (error) {
    return `.mcp.yaml: ${(error as Error).message}`;
  }
  const servers = config?.mcpServers;
  if (!servers || typeof servers !== "object" || Array.isArray(servers))
    return ".mcp.yaml: mcpServers must be a map of servers";
  for (const [name, server] of Object.entries(servers as Record<string, unknown>)) {
    const s = server as Record<string, unknown> | null;
    if (!s || typeof s !== "object" || (typeof s.command !== "string" && typeof s.url !== "string"))
      return `.mcp.yaml: server '${name}' needs a string command or url`;
  }
  return { config, servers: servers as Record<string, Record<string, unknown>> };
};

/** The writer of one run. */
const writerOf =
  (root: string, check: boolean, out: AgentProjection) =>
  /**
   * Writes `text` at `rel` unless it is there; a file of someone else's is a conflict. `same` accepts a file that
   * differs in bytes but does what `text` does (the starter's documented `CLAUDE.md`), which is then left as it is.
   */
  (
    rel: string,
    text: string,
    ours: (current: string) => boolean,
    same: (current: string) => boolean = () => false,
  ): void => {
    const path = join(root, rel);
    const present = existsSync(path) && !isLink(path);
    const current = present ? readFileSync(path, "utf8") : undefined;
    if (current === text || (current !== undefined && same(current))) {
      out.ok += 1;
      return;
    }
    if (current !== undefined && !ours(current)) {
      out.conflict.push(`${rel}: a file stackra agents sync did not generate`);
      return;
    }
    if (check) {
      out.drift.push(`${rel}: ${present ? "stale" : "missing"}`);
      return;
    }
    if (isLink(path)) rmSync(path);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    out.written.push(rel);
  };

/** Removes (or, with check, reports) the generated `*.<ext>` files in `dir` that `kept` does not hold. */
const prune = (
  root: string,
  dir: string,
  ext: string,
  kept: ReadonlySet<string>,
  marker: string,
  check: boolean,
  out: AgentProjection,
): void => {
  const abs = join(root, dir);
  for (const file of existsSync(abs) ? readdirSync(abs) : []) {
    const path = join(abs, file);
    if (kept.has(file) || isLink(path) || !file.endsWith(ext)) continue;
    if (!readFileSync(path, "utf8").includes(marker)) continue;
    if (check) out.drift.push(`${dir}/${file}: stale, its source is gone or not projected here`);
    else {
      rmSync(path);
      out.pruned.push(`${dir}/${file}`);
    }
  }
};

/** Links each `.agents/<kind>/<entry>` into an assistant's folder. */
const link = (
  root: string,
  dir: string,
  check: boolean,
  out: AgentProjection,
  map: Readonly<Record<string, string | null>>,
): void => {
  for (const kind of LINKED) {
    const dest = map[kind];
    if (dest === null || dest === undefined) continue;
    for (const entry of entriesOf(root, kind)) {
      const rel = `${dir}/${dest}/${entry}`;
      const path = join(root, rel);
      const target = relative(dirname(path), join(root, SOURCE, kind, entry));
      if (isLink(path) && readlinkSync(path) === target) {
        out.ok += 1;
        continue;
      }
      if (existsSync(path) && !isLink(path)) {
        out.conflict.push(`${rel}: a real file where a link to ${SOURCE}/${kind}/${entry} belongs`);
        continue;
      }
      if (check) {
        out.drift.push(`${rel}: ${isLink(path) ? "points elsewhere" : "missing"}`);
        continue;
      }
      if (isLink(path)) rmSync(path);
      mkdirSync(dirname(path), { recursive: true });
      symlinkSync(target, path);
      out.linked.push(rel);
    }
  }
};

/**
 * Projects `.agents/` into every tool's files.
 *
 * @param root - the repository's root.
 * @param options - `check`: write nothing and report drift.
 * @returns what was (or would be) written, linked and pruned, and every drift, conflict and broken source.
 * @example
 * const result = syncAgents("/repo", { check: true });
 * result.drift.length + result.conflict.length + result.broken.length; // 0 when in sync
 */
export function syncAgents(
  root: string,
  options: { readonly check?: boolean } = {},
): AgentProjection {
  const check = options.check === true;
  const out: AgentProjection = {
    written: [],
    linked: [],
    pruned: [],
    ok: 0,
    drift: [],
    conflict: [],
    broken: [],
  };
  const models = modelsOf(root);
  if (typeof models === "string") {
    out.broken.push(models);
    return out;
  }
  const write = writerOf(root, check, out);
  const agents: { entry: string; agent: AgentSource; body: string }[] = [];
  for (const entry of entriesOf(root, "agents").filter((e) => /^[a-z][a-z0-9-]*\.md$/.test(e))) {
    const read = agentOf(
      readFileSync(join(root, SOURCE, "agents", entry), "utf8"),
      entry,
      models,
      (skill) => existsSync(join(root, SOURCE, "skills", skill, "SKILL.md")),
    );
    if (typeof read === "string") out.broken.push(`${SOURCE}/agents/${entry}: ${read}`);
    else agents.push({ entry, ...read });
  }
  // The guard goes where any assistant would run it, before the links, so `.claude/hooks/` links it too.
  // OpenCode is set up by its folder or by its config file alone.
  const opencode = [".opencode", "opencode.json", "opencode.jsonc"].some((p) =>
    existsSync(join(root, p)),
  );
  if (existsSync(join(root, ".claude")) || opencode) deliverGuard(root, check, out);
  if (existsSync(join(root, ".claude"))) applySettingsFloor(root, check, out);
  // The kit does not write the OpenCode plugin, so check only says when none runs the guard.
  if (opencode) checkOpenCodeGuard(root, out);
  // Before the links, so the hooks folder links the list too.
  if (
    existsSync(join(root, SOURCE, "hooks")) &&
    agents.length > 0 &&
    !refuseLinks(root, [SOURCE, `${SOURCE}/hooks`], out)
  )
    write(
      `${SOURCE}/hooks/_reviewer-agents.mjs`,
      reviewerModule(
        agents
          .filter((a) => a.agent.reviewer)
          .map((a) => a.agent.name)
          .toSorted(),
      ),
      (current) => current.includes(`generated from ${SOURCE}/agents (reviewer: true)`),
    );
  for (const [name, { dir, map }] of Object.entries(AGENT_ASSISTANTS) as [
    "claude" | "opencode",
    (typeof AGENT_ASSISTANTS)["claude"],
  ][]) {
    // A linked assistant folder is a conflict; nothing is written or linked through it.
    if (!existsSync(join(root, dir)) || refuseLinks(root, [dir], out)) continue;
    link(root, dir, check, out, map);
    if (map.agents === null) continue;
    const projected = agents.filter((a) => projectsTo(a.agent, name, models));
    for (const { entry, agent, body } of projected) {
      const sourceRel = `${SOURCE}/agents/${entry}`;
      write(
        `${dir}/${map.agents}/${entry}`,
        renderAgent(name, agent, body, models, sourceRel),
        (current) => current.includes(`<!-- generated from ${sourceRel} by `),
      );
    }
    // A generated agent whose source is gone, or no longer goes to this assistant, is removed.
    prune(
      root,
      `${dir}/${map.agents}`,
      ".md",
      new Set(projected.map((a) => a.entry)),
      `<!-- generated from ${SOURCE}/agents/`,
      check,
      out,
    );
  }
  // A `CLAUDE.md` that only imports AGENTS.md (the starter ships one with its file contract) already does what the
  // generated one does, so it is kept, not reported as a conflict (STA-3462, R5).
  if (existsSync(join(root, "AGENTS.md")))
    write(
      "CLAUDE.md",
      CLAUDE_MD,
      (current) => /generated by/i.test(current) && current.includes("@AGENTS.md"),
      importsOnlyAgentsMd,
    );
  if (existsSync(join(root, ".cursor"))) {
    const rules = entriesOf(root, "rules").filter((e) => e.endsWith(".md"));
    for (const entry of rules) {
      const sourceRel = `${SOURCE}/rules/${entry}`;
      const rule = cursorRule(readFileSync(join(root, sourceRel), "utf8"), sourceRel);
      if (typeof rule === "string") out.broken.push(`${sourceRel}: ${rule}`);
      else
        write(`.cursor/rules/${entry.replace(/\.md$/, ".mdc")}`, rule.text, (current) =>
          current.includes(`<!-- generated from ${sourceRel} by `),
        );
    }
    prune(
      root,
      ".cursor/rules",
      ".mdc",
      new Set(rules.map((e) => e.replace(/\.md$/, ".mdc"))),
      `<!-- generated from ${SOURCE}/rules/`,
      check,
      out,
    );
  }
  const mcp = mcpOf(root);
  if (typeof mcp === "string") out.broken.push(mcp);
  else if (mcp !== undefined) {
    const text = `${JSON.stringify(mcp.config, null, 2)}\n`;
    const target = join(root, ".mcp.json");
    const present = existsSync(target);
    if (present && readFileSync(target, "utf8") === text) out.ok += 1;
    else if (check) {
      // gitignored and rendered locally: a fresh clone has none, so only a stale one is drift
      if (present) out.drift.push(".mcp.json: stale");
      else out.ok += 1;
    } else {
      writeFileSync(target, text);
      out.written.push(".mcp.json");
    }
    if (existsSync(join(root, ".codex")))
      write(".codex/config.toml", codexConfig(mcp.servers), (current) =>
        current.startsWith("# Generated from .mcp.yaml by "),
      );
  }
  return out;
}
