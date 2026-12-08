/**
 * Stackra file contract:
 * Purpose: unit tests of `writeWorkerDevFiles`: the dev config is the build config with the local bindings (vars,
 *          Hyperdrive stand-in, the consumed queue's consumer, KV, R2) and no value; the dev variables file holds the
 *          given values as quoted dotenv lines with mode 0600 (also over a looser file an earlier run left), is
 *          removed when there is nothing to hold, and a missing build config is refused naming the export.
 * Boundary: test only; writes a temporary workspace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 11); STA-3294 (Q10).
 */
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { writeWorkerDevFiles } from "#node/dev-worker/functions/write-worker-dev-files.function";

import {
  makeWorkerWorkspace,
  WORKER_FACTS,
  type WorkerWorkspace,
} from "./fixtures/dev-worker-workspace.fixture";

let workspace: WorkerWorkspace | undefined;

afterEach(() => {
  workspace?.dispose();
  workspace = undefined;
});

/** The dev config written for the member, parsed past its header. */
function devConfig(member: string): Record<string, unknown> {
  const text = readFileSync(join(member, ".stackra", "worker", "wrangler.dev.jsonc"), "utf8");
  return JSON.parse(
    text
      .split("\n")
      .filter((line) => !line.startsWith("//"))
      .join("\n"),
  ) as Record<string, unknown>;
}

describe("writeWorkerDevFiles", () => {
  it("writes the dev config with the local bindings and the dev variables beside it", () => {
    workspace = makeWorkerWorkspace();
    const { member } = workspace;
    const file = writeWorkerDevFiles(member, WORKER_FACTS, {
      SESSION_SECRET: 'a"b',
      STACKRA_DEV_ISSUER_KEYS: '{"keys":[]}',
    });
    const config = devConfig(member);
    expect(config["name"]).toBe("example-dev");
    expect(config["vars"]).toEqual({
      STACKRA_WORKER_PLATFORM: "local",
      STACKRA_ENVIRONMENT: "dev",
    });
    expect(config["hyperdrive"]).toEqual([
      { binding: "HYPERDRIVE", id: "00000000000000000000000000000000" },
    ]);
    expect((config["queues"] as { consumers: unknown[] }).consumers).toEqual([
      { queue: "dev-default", max_batch_size: 10, max_batch_timeout: 1, max_retries: 3 },
    ]);
    expect(config["kv_namespaces"]).toEqual([{ binding: "CACHE", id: "CACHE" }]);
    expect(config["r2_buckets"]).toEqual([{ binding: "FILES", bucket_name: "example-files" }]);
    expect(JSON.stringify(config)).not.toContain("SESSION_SECRET");

    expect(file).toBe(join(member, ".stackra", "worker", ".dev.vars"));
    expect(readFileSync(file, "utf8")).toBe(
      'SESSION_SECRET="a\\"b"\nSTACKRA_DEV_ISSUER_KEYS="{\\"keys\\":[]}"\n',
    );
    if (process.platform !== "win32") expect(statSync(file).mode & 0o777).toBe(0o600);

    writeWorkerDevFiles(member, WORKER_FACTS, {});
    expect(existsSync(file)).toBe(false);
  });

  it("sets a variables file an earlier run left back to mode 0600", () => {
    workspace = makeWorkerWorkspace();
    const { member } = workspace;
    const left = join(member, ".stackra", "worker", ".dev.vars");
    writeFileSync(left, "OLD=1\n", { mode: 0o644 });
    writeWorkerDevFiles(member, WORKER_FACTS, { SESSION_SECRET: "s" });
    expect(readFileSync(left, "utf8")).toBe('SESSION_SECRET="s"\n');
    if (process.platform !== "win32") expect(statSync(left).mode & 0o777).toBe(0o600);
  });

  it("refuses a member the export has not run in, naming it", () => {
    workspace = makeWorkerWorkspace();
    rmSync(join(workspace.member, ".stackra", "worker", "wrangler.jsonc"));
    expect(() => writeWorkerDevFiles(workspace?.member ?? "", WORKER_FACTS, {})).toThrow(
      /workers:export --env dev/,
    );
  });
});
