/**
 * Stackra file contract:
 * Purpose: unit tests of `exportWorkerBuilds`: each generated service member of `targets.cloudflare-workers` is exported
 *          through the injected exporter (with its folder), its facts are checked, and the id-free build config is
 *          written beside them with the environment's Worker name, the target's compatibility date and `main` relative
 *          to the config; a hand-written member is skipped, a named member alone is exported, facts in another shape
 *          and a target with no such member are refused.
 * Boundary: test only; a temporary repository and a fake exporter, no gen and no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1, 2 and 11).
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { exportWorkerBuilds } from "#node/functions/export-worker-builds.function";

/** The shared facts fixture. */
const FACTS = JSON.parse(
  readFileSync(
    new URL(
      "../../../core/constants/__tests__/fixtures/worker-build-facts.fixture.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as Record<string, unknown>;

/** A repository whose root runway sends `example` to Workers as a generated service beside a hand-written Worker. */
function repository(): string {
  const root = mkdtempSync(join(tmpdir(), "runway-workers-export-"));
  writeFileSync(
    join(root, "runway.yaml"),
    [
      "version: 3",
      "project: acme",
      "environments:",
      "  staging:",
      "    region: me",
      "targets:",
      "  cloudflare-workers:",
      '    compatibilityDate: "2026-10-06"',
      "    members:",
      "      example:",
      "        path: services/example",
      "        compatibilityFlags: [no_handle_cross_request_promise_resolution]",
      "        service:",
      "          hyperdrive:",
      "            id: EXAMPLE_HYPERDRIVE_ID",
      "      registry:",
      "        path: workers/registry",
      "",
    ].join("\n"),
  );
  mkdirSync(join(root, "services/example"), { recursive: true });
  return root;
}

/** The build config written for `example`, its comment lines dropped. */
function written(root: string): Record<string, unknown> {
  const text = readFileSync(join(root, "services/example/.stackra/worker/wrangler.jsonc"), "utf8");
  return JSON.parse(
    text
      .split("\n")
      .filter((line) => !line.startsWith("//"))
      .join("\n"),
  ) as Record<string, unknown>;
}

describe("exportWorkerBuilds", () => {
  it("exports each generated service through gen and writes its id-free build config", async () => {
    const root = repository();
    const asked: string[] = [];
    const rows = await exportWorkerBuilds({
      root,
      environment: "staging",
      exporter: async (at, member) => {
        asked.push(`${at === root ? "<root>" : at}:${member}`);
        return FACTS as never;
      },
    });
    expect(asked).toEqual(["<root>:services/example"]);
    expect(rows.map(({ member, worker, build }) => ({ member, worker, build }))).toEqual([
      {
        member: "example",
        worker: "example-staging",
        build: "services/example/.stackra/worker/wrangler.jsonc",
      },
    ]);
    expect(written(root)).toMatchObject({
      name: "example-staging",
      main: "../entry/worker.ts",
      compatibility_date: "2026-10-06",
      compatibility_flags: ["nodejs_compat", "no_handle_cross_request_promise_resolution"],
      version_metadata: { binding: "CF_VERSION_METADATA" },
    });
    // Names only: no id-bearing block.
    expect(Object.keys(written(root))).not.toContain("hyperdrive");
  });

  it("refuses facts in another shape, and a target with no such member", async () => {
    const root = repository();
    await expect(
      exportWorkerBuilds({
        root,
        environment: "staging",
        exporter: async () => ({ ...FACTS, version: 2 }) as never,
      }),
    ).rejects.toBeInstanceOf(RunwayInvalidError);
    await expect(
      exportWorkerBuilds({
        root,
        environment: "staging",
        member: "registry",
        exporter: async () => FACTS as never,
      }),
    ).rejects.toBeInstanceOf(RunwayUnresolvedError);
  });
});
