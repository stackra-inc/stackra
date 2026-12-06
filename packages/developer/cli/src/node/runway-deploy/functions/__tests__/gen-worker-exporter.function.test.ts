/**
 * Stackra file contract:
 * Purpose: unit tests of `genWorkerExporter`: it runs gen on the member folder (paths relative to the repository root),
 *          then reads and checks the facts gen wrote; a refused gen run and a member gen wrote no facts for are refused
 *          naming the fix, and facts in another shape fail their schema.
 * Boundary: test only; `runGen` is mocked and the member is a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 2).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

const gen = vi.hoisted(() => ({ clean: true, roots: [] as string[] }));

vi.mock("#node/functions/run-gen.function", () => ({
  runGen: async (root: string) => {
    gen.roots.push(root);
    return gen.clean;
  },
}));

const { genWorkerExporter } =
  await import("#node/runway-deploy/functions/gen-worker-exporter.function");

/** Facts in the shape gen writes (`WORKER_BUILD_FACTS_SCHEMA` of @stackra/runway). */
const FACTS = JSON.stringify({
  version: 1,
  member: "example",
  main: ".stackra/entry/worker.ts",
  compatibilityFlags: ["nodejs_compat"],
  queues: [],
  crons: [{ cron: "* * * * *", runs: "tick" }],
  durableObjects: [],
  buckets: [],
  kv: [],
  secrets: [],
  probes: { health: "/healthz", ready: "/readyz" },
  versionProof: {
    binding: "CF_VERSION_METADATA",
    header: "x-stackra-version",
    route: "/-/version",
  },
});

const io = { out: () => undefined, err: () => undefined, inherit: false };

describe("genWorkerExporter", () => {
  it("runs gen on the member and answers its checked facts", async () => {
    const root = mkdtempSync(join(tmpdir(), "stackra-worker-export-"));
    mkdirSync(join(root, "services/example/.stackra/worker"), { recursive: true });
    writeFileSync(join(root, "services/example/.stackra/worker/stackra-worker.json"), FACTS);
    const facts = await genWorkerExporter(io)(root, "services/example");
    expect(gen.roots.at(-1)).toBe(join(root, "services/example"));
    expect(facts.member).toBe("example");
  });

  it("refuses a refused gen run, a member with no facts and facts in another shape", async () => {
    const root = mkdtempSync(join(tmpdir(), "stackra-worker-export-"));
    mkdirSync(join(root, "services/example/.stackra/worker"), { recursive: true });
    gen.clean = false;
    await expect(genWorkerExporter(io)(root, "services/example")).rejects.toThrow(
      "stackra gen refused services/example",
    );
    gen.clean = true;
    await expect(genWorkerExporter(io)(root, "services/example")).rejects.toThrow(
      "destinations.services: cloudflare-workers",
    );
    writeFileSync(
      join(root, "services/example/.stackra/worker/stackra-worker.json"),
      JSON.stringify({ ...JSON.parse(FACTS), version: 2 }),
    );
    await expect(genWorkerExporter(io)(root, "services/example")).rejects.toThrow();
  });
});
