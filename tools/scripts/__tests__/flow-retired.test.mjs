/**
 * Stackra file contract:
 * Purpose: Figentra Flow and the spec gate stay retired (owner's ruling of 2026-12-04, release 0.34.0, loop 1 step 6,
 *   item A4; replaces the ADR 0536 split this file checked before). No `.flow/` file, no Flow preset, no specs folder,
 *   no spec skill and no spec-gate adapter come back; no root script runs `fflow` or `stackra spec`; and no agent
 *   source or agent doc page tells anyone to run a Flow command, a Flow slash command or the retired spec gate. The
 *   written rule "no code without an answered questionnaire and a plan" stays in AGENTS.md.
 * Boundary: test only; reads the repository's tracked files. `.agents/hooks/` is left out: its Flow guard is replaced
 *   by the owner's patch of the repository-gating files, which carries its own tests.
 * Runtime: node (node --test, in `pnpm validate`)
 * Governing contract: the owner's ruling of 2026-12-04 (Flow retired, spec gate removed); STA-3268; ADR 0362 (the
 *   rule, now written only).
 * Secrets: none.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
/** The tracked files under the given paths. */
const tracked = (...paths) =>
  execFileSync("git", ["ls-files", "--", ...paths], { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);

/**
 * What tells a reader to use Flow or the spec gate: an `fflow …` code span, a Flow slash command (`/flow-specify`),
 * or a `spec gate` / `spec trace` / `spec:gate` / `spec:trace` call. A sentence that says they are retired names none
 * of these as a code span to run, so it passes.
 */
const FLOW_USE = [
  { what: "an fflow command", re: /`(?:pnpm exec )?fflow [^`\n]*`/g },
  { what: "a Flow slash command", re: /`\/flow-[a-z]+[^`\n]*`/g },
  { what: "the spec gate", re: /`(?:pnpm )?spec:(?:gate|trace|sync|linear)[^`\n]*`/g },
  { what: "the spec gate", re: /`(?:stackra|pnpm exec stackra) spec (?:gate|trace)[^`\n]*`/g },
];

/**
 * Every Flow or spec-gate use in a text.
 * @param {string} text
 * @returns {string[]} one entry per use, `<what>: <the span>`
 */
export function flowUses(text) {
  return FLOW_USE.flatMap(({ what, re }) => [...text.matchAll(re)].map((m) => `${what}: ${m[0]}`));
}

test("flowUses finds a Flow or spec-gate call and passes a retirement note", () => {
  assert.deepEqual(flowUses("Run `pnpm exec fflow land 4` and `/flow-specify` first."), [
    "an fflow command: `pnpm exec fflow land 4`",
    "a Flow slash command: `/flow-specify`",
  ]);
  assert.deepEqual(flowUses("then `pnpm spec:gate ci` and `stackra spec trace ci`"), [
    "the spec gate: `pnpm spec:gate ci`",
    "the spec gate: `stackra spec trace ci`",
  ]);
  assert.deepEqual(flowUses("Figentra Flow and the spec gate were retired in 0.34.0."), []);
});

test("no Flow install, preset, specs folder, spec skill or spec-gate adapter is back", () => {
  for (const path of [
    ".flow",
    "packages/developer/flow-preset",
    ".agents/specs",
    ".agents/quality-words.yaml",
    ".agents/skills/docs-spec-flow",
    ".agents/agents/spec-writer.md",
    ".agents/templates/spec-template.md",
    ".agents/templates/tasks-template.md",
    "tools/scripts/spec-gate.mjs",
  ])
    assert.deepEqual(tracked(path), [], `${path} is tracked again`);
  const skills = tracked(".agents/skills").filter((p) => p.startsWith(".agents/skills/flow-"));
  assert.deepEqual(skills, [], "a flow-* skill is back");
});

test("no root script runs Flow or the spec gate", () => {
  const { scripts } = JSON.parse(read("package.json"));
  for (const name of ["spec:gate", "spec:trace", "spec:sync", "spec:linear"])
    assert.equal(scripts[name], undefined, `the ${name} script is back`);
  for (const [name, command] of Object.entries(scripts)) {
    assert.doesNotMatch(command, /(^|[\s;&|])fflow\s/, `${name} runs fflow`);
    assert.doesNotMatch(command, /stackra\.mjs spec /, `${name} runs the retired spec gate`);
  }
});

test("no agent source or agent doc page tells anyone to use Flow or the spec gate", () => {
  const sources = tracked(
    ".agents/skills",
    ".agents/rules",
    ".agents/agents",
    ".agents/templates",
    ".agents/README.md",
    "AGENTS.md",
    "README.md",
    "CONTRIBUTING.md",
    "docs",
    "apps/docs/src/docs/agents",
    "apps/docs/src/docs/runbooks",
  ).filter((p) => /\.(md|mdx)$/.test(p) && existsSync(join(ROOT, p)));
  const problems = sources.flatMap((path) => flowUses(read(path)).map((u) => `${path}: ${u}`));
  assert.deepEqual(problems, []);
});

test("the questionnaire-and-plan rule stays written, and the constitution lives in .agents/", () => {
  assert.match(
    read("AGENTS.md"),
    /No code is written without an answered questionnaire and a plan\./,
  );
  assert.equal(existsSync(join(ROOT, ".agents/constitution.md")), true);
});
