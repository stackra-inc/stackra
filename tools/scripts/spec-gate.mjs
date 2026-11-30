#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: `node tools/scripts/spec-gate.mjs …`, kept for the plan-gate hook (`.agents/hooks/_rules.mjs`): `checkSpec`
 *   and `specDir` for the repository's own configuration, and `stackra spec gate …` when called directly.
 * Boundary: an adapter only; @stackra/agents holds the rules and their tests (STA-2941). Reads `.agents/agents.yaml`.
 * Runtime: node
 * Governing contract: ADR 0502; ADR 0362 (the plan gate); STA-2941.
 * Secrets: none.
 */
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

// By path, not by name: a root dependency on @stackra/agents (tier:lib) would put it under every tier:config member
// in turbo's graph (`pnpm boundaries`). These are the files the package's default export condition resolves to.
import { checkSpec as rules } from "../../packages/developer/agents/dist/index.mjs";
import {
  loadAgentsConfig,
  runSpecGate,
  specDir as folderOf,
} from "../../packages/developer/agents/dist/node.mjs";

/** The top of the working directory's checkout, else the directory. */
const ROOT = (() => {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
  } catch {
    return process.cwd();
  }
})();

/**
 * The problems that stop a spec from being planned, under the repository's key scheme and rule set.
 * @param {string} text spec.md
 * @param {string} [root]
 * @returns {string[]}
 */
export function checkSpec(text, root = ROOT) {
  const { keys, rules: set } = loadAgentsConfig(root);
  return rules(text, keys, set);
}

/**
 * The branch's spec folder, or why there is none.
 * @param {{ root?: string, branch?: string, key?: string, slug?: string }} [options]
 */
export function specDir(options = {}) {
  return folderOf({ root: ROOT, ...options });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = runSpecGate(process.argv.slice(2), {
    root: ROOT,
    env: process.env,
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
  });
