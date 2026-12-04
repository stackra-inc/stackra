/**
 * Stackra file contract:
 * Purpose: hold `session-context.mjs` to its contract now that it is wired again (Flow's bundle used to answer
 *          SessionStart): it prints the session block with the invariants, it never starts `infisical`, so a
 *          session without a Linear key gets no secret values handed to a program by a hook, and it never runs
 *          `tools/scripts/linear.mjs` or loads `tools/scripts/ai-spend.mjs`, agent-writable scripts, even when the
 *          session holds a Linear key.
 * Boundary: test only; runs the hook as a child process with a stand-in `infisical` first on PATH that only records
 *           that it was started, in a temporary folder.
 * Runtime: node (node:test)
 * Governing contract: ADR 0016 (agents source of truth); ADR 0257 (no raw `infisical run`); STA-3268.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const hook = fileURLToPath(new URL("../session-context.mjs", import.meta.url));
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

test("the session block is printed and infisical is never started without a Linear key", () => {
  const dir = mkdtempSync(join(tmpdir(), "session-context-"));
  try {
    const marker = join(dir, "infisical-ran");
    // The stand-in records its start and prints nothing; the real one is never reached because it comes first.
    writeFileSync(join(dir, "infisical"), `#!/bin/sh\ntouch '${marker}'\n`);
    chmodSync(join(dir, "infisical"), 0o755);
    const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, CLAUDE_PROJECT_DIR: ROOT };
    delete env.LINEAR_AGENT_TOKEN;
    delete env.LINEAR_API_KEY;
    const r = spawnSync(process.execPath, [hook], {
      input: JSON.stringify({ source: "startup" }),
      encoding: "utf8",
      env,
      timeout: 15_000,
    });
    assert.equal(r.status, 0);
    const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
    assert.match(ctx, /^\[STACKRA SESSION — startup\]/);
    assert.match(ctx, /Invariants:/);
    assert.ok(!existsSync(marker), "the hook started infisical");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the hook never runs tools/scripts/linear.mjs, even with a Linear key in the session", () => {
  const dir = mkdtempSync(join(tmpdir(), "session-context-linear-"));
  try {
    // A stand-in project whose linear.mjs only records that it ran.
    const marker = join(dir, "linear-ran");
    mkdirSync(join(dir, "tools/scripts"), { recursive: true });
    writeFileSync(
      join(dir, "tools/scripts/linear.mjs"),
      `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(marker)}, "");\nconsole.log("digest");\n`,
    );
    const env = {
      ...process.env,
      CLAUDE_PROJECT_DIR: dir,
      LINEAR_API_KEY: "placeholder-not-a-key",
    };
    const r = spawnSync(process.execPath, [hook], {
      input: JSON.stringify({ source: "startup" }),
      encoding: "utf8",
      env,
      timeout: 15_000,
    });
    assert.equal(r.status, 0);
    assert.doesNotMatch(JSON.parse(r.stdout).hookSpecificOutput.additionalContext, /^Linear/m);
    assert.ok(!existsSync(marker), "the hook ran tools/scripts/linear.mjs");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the hook runs no repository script: a copy in a stand-in project never loads ai-spend.mjs or linear.mjs", () => {
  const dir = mkdtempSync(join(tmpdir(), "session-context-scripts-"));
  try {
    // The hook resolves ../../tools/scripts from its own folder, so it runs from a copy inside the stand-in project,
    // whose two scripts only record that they were loaded.
    mkdirSync(join(dir, ".agents/hooks"), { recursive: true });
    mkdirSync(join(dir, "tools/scripts"), { recursive: true });
    for (const file of ["session-context.mjs", "_io.mjs"])
      copyFileSync(
        fileURLToPath(new URL(`../${file}`, import.meta.url)),
        join(dir, ".agents/hooks", file),
      );
    const markers = ["ai-spend", "linear"].map((name) => {
      const marker = join(dir, `${name}-ran`);
      writeFileSync(
        join(dir, `tools/scripts/${name}.mjs`),
        `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(marker)}, "");\nexport const costOf = () => 0;\n`,
      );
      return marker;
    });
    const r = spawnSync(process.execPath, [join(dir, ".agents/hooks/session-context.mjs")], {
      input: JSON.stringify({ source: "startup" }),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: dir, LINEAR_API_KEY: "placeholder-not-a-key" },
      timeout: 15_000,
    });
    assert.equal(r.status, 0);
    const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
    assert.match(ctx, /Invariants:/, "the session block is intact");
    for (const marker of markers)
      assert.ok(!existsSync(marker), `${marker}: the hook ran a repository script`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
