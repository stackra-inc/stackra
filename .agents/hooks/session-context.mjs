#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: the SessionStart hook (startup|resume|compact|clear): re-states the invariants that must survive
 *          compaction, plus the repo state.
 * Boundary: reads git state and prints context; never blocks and writes nothing.
 * Runtime: node (agent hook)
 * Governing contract: ADR 0016 (agents source of truth); ADR 0002 (2026-10-27 amendment, docs paths); STA-3268 (no
 *                     Linear digest and no OpenCode spend line at session start: neither runs an agent-writable script).
 */
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readStdin, context } from "./_io.mjs";

const input = await readStdin();
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const sh = (cmd) => {
  try {
    return execSync(cmd, { cwd: root, stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "";
  }
};

const git = existsSync(`${root}/.git`);
const branch = git ? sh("git rev-parse --abbrev-ref HEAD") : "(no git)";
const dirty = git ? sh("git status --short | head -15") : "";

const lines = [
  `[STACKRA SESSION — ${input.source ?? "start"}] branch: ${branch}`,
  "Invariants:",
  "0. Layout: apps/{console,docs,mobile}, packages/<category>/<name>, services/*, workers/* (Cloudflare Workers, tier:app, ADR 0284) are independent members in plain TypeScript (entry src/main.ts; no Encore files in a service — Encore is the generated runtime in the gitignored .stackra/encore, ADRs 0091/0124), mobile uses code-based navigation, docs in apps/docs/src/docs.",
  "1. Packages live at packages/<category>/<name> (flat inside one category) and are named @stackra/<name>. A package never imports an app, a service or another package's src/ (packages/tooling/oxlint/src/boundaries.jsonc).",
  "2. Every member extends one @stackra/typescript-config preset, one @stackra/vitest-config preset, and declares exactly one turbo tier tag (tier:config|lib|app|service).",
  "3. Versions live only in pnpm-workspace.yaml catalogs (catalogMode: strict). A member's package.json names catalog:<name> or workspace:* — `pnpm validate` fails otherwise.",
  "4. Every test file sits directly in a __tests__/ folder beside its subject (src/**/__tests__/<name>.test.ts); there is no root tests/ folder and no .spec. An app's e2e lives in that app (ADR 0022, enforced by pnpm validate).",
  "5. Docs are apps/docs (Fumadocs on a Worker, ADR 0514). Pages and ADRs live in apps/docs/src/docs (ADRs in apps/docs/src/docs/adr, served at /adr/<file>), assets in apps/docs/src/assets, the site config in apps/docs/src/config/docs.config.ts; gen writes the Fumadocs site to apps/docs/.stackra/site.",
  "6. Secrets: never print, read or write a value. Values are set by a human; developer tokens live in the vault.",
  "7. Worktrees: WIP commits, never stash (refs/stash is shared by every worktree). Destructive git and rm -rf run only in your own worktree (ADR 0293).",
  "8. Done = `pnpm verify` green (format, lint, typecheck, test, build, validate, boundaries, knip). Conventional commits; changesets for releases.",
];
if (dirty) lines.push("Working tree:", dirty);

// No OpenCode spend line: importing the agent-writable tools/scripts/ai-spend.mjs at every session start would run
// code an agent can edit outside the guard, the same reason as the Linear digest below (STA-3268). `pnpm ai:spend`
// still prints it on request.
// No Linear digest: running the agent-writable tools/scripts/linear.mjs at every session start, with a Linear key in
// the session, would run code an agent can edit outside the guard (review of the guard swap, L3). It was dormant
// under Flow, so nothing is lost; `pnpm linear` still prints it on request.
context("SessionStart", lines.join("\n"));
