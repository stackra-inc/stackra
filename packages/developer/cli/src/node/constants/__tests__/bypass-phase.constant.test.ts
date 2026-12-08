/**
 * Stackra file contract:
 * Purpose: unit tests of the `bypass` phase over a real folder tree: it is skipped in the core repository and in an
 *          app with no app code; in an app it reads `apps/` and `services/` source, leaves tests, generated output,
 *          dependencies and type declarations out, and with `--affected` reads only the changed files.
 * Boundary: test only; `checkoutKind` is replaced, the files are real, in a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0142; STA-3633 (S10).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { BYPASS_PHASE } from "#node/constants/bypass-phase.constant";
import { captureIo } from "#node/functions/capture-io.function";
import type { CheckRun } from "#node/types/check-run.type";

const state = vi.hoisted(() => ({ kind: "app" as "core" | "app" }));

vi.mock("#node/functions/checkout-kind.function", () => ({ checkoutKind: () => state.kind }));

/** A folder holding `files` (path to contents). */
function tree(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), "bypass-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** A run over `root`. */
const runIn = (root: string, files?: readonly string[]): CheckRun => ({
  root,
  fix: false,
  files,
  base: undefined,
  ci: false,
  io: captureIo().io,
});

/** A banned import. */
const HONO = 'import { Hono } from "hono";\n';

beforeEach(() => {
  state.kind = "app";
});

describe("the bypass phase", () => {
  it("is skipped in the core repository, where the packages wrap the vendors", async () => {
    state.kind = "core";
    const root = tree({ "apps/web/src/a.ts": HONO });
    expect(await BYPASS_PHASE.run(runIn(root))).toEqual({
      findings: [],
      skipped: "the core repository",
    });
  });

  it("is skipped in an app with no app code", async () => {
    expect(await BYPASS_PHASE.run(runIn(tree({ "README.md": "# app\n" })))).toEqual({
      findings: [],
      skipped: "no app code",
    });
  });

  it("reads only shipped app source", async () => {
    const root = tree({
      "services/orders/src/app.ts": HONO,
      "apps/web/src/main.tsx": 'import { Button } from "@heroui/react";\n',
      "services/orders/src/__tests__/app.test.ts": HONO,
      "services/orders/src/app.spec.ts": HONO,
      "services/orders/src/env.d.ts": HONO,
      "services/orders/.stackra/gen/x.ts": HONO,
      "services/orders/node_modules/hono/index.js": HONO,
      "packages/kit/src/driver.ts": HONO,
    });
    const { findings } = await BYPASS_PHASE.run(runIn(root));
    expect(findings.map((finding) => [finding.path, finding.line])).toEqual([
      ["apps/web/src/main.tsx", 1],
      ["services/orders/src/app.ts", 1],
    ]);
  });

  it("reads only the affected files with --affected", async () => {
    const root = tree({ "services/a/src/a.ts": HONO, "services/a/src/b.ts": HONO });
    const { findings } = await BYPASS_PHASE.run(runIn(root, ["services/a/src/b.ts"]));
    expect(findings.map((finding) => finding.path)).toEqual(["services/a/src/b.ts"]);
    expect(await BYPASS_PHASE.run(runIn(root, ["README.md"]))).toEqual({ findings: [] });
  });
});
