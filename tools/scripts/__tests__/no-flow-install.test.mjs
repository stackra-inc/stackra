/**
 * Stackra file contract:
 * Purpose: the repository holds no Figentra Flow install (STA-2941): no `.flow/`, no `flow.config.json`, no
 *   `@figentra-oss/flow` dependency or catalog entry, no `packages/developer/flow-preset`; the scripts run the
 *   `stackra` spec and agent commands; the constitution is `.agents/constitution.md`.
 * Boundary: test only; reads the repository's files.
 * Runtime: node (node --test, in `pnpm validate`)
 * Governing contract: STA-2941; ADR 0502.
 * Secrets: none.
 */
// @covers sta-2941:AC-005 sta-2941:AC-007
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

test("no Figentra Flow install remains", () => {
  for (const path of [".flow", "flow.config.json", "packages/developer/flow-preset"])
    assert.equal(existsSync(join(ROOT, path)), false, `${path} is back`);
  assert.doesNotMatch(read("pnpm-workspace.yaml"), /^\s*"@figentra-oss\/flow":/m);
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.devDependencies["@figentra-oss/flow"], undefined);
  for (const name of [
    "prepare",
    "validate",
    "spec:gate",
    "spec:trace",
    "agents:sync",
    "agents:check",
  ])
    assert.doesNotMatch(pkg.scripts[name], /(^|[^-])fflow /, `${name} still runs fflow`);
  assert.match(pkg.scripts.validate, /stackra\.mjs spec gate ci .*stackra\.mjs spec trace ci/);
});

test("the constitution lives in .agents/", () => {
  assert.equal(existsSync(join(ROOT, ".agents/constitution.md")), true);
});
