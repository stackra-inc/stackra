/**
 * Stackra file contract:
 * Purpose: unit tests of `devWorkerPort`: the member's own dev port first, then the gateway port of the dev facts, then
 *          the default when there are no facts or they do not parse.
 * Boundary: test only; reads a temporary workspace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296 (decision 1); STA-3294 (Q10).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { devWorkerPort } from "#node/dev-worker/functions/dev-worker-port.function";

import { makeWorkerWorkspace, type WorkerWorkspace } from "./fixtures/dev-worker-workspace.fixture";

let workspace: WorkerWorkspace | undefined;

afterEach(() => {
  workspace?.dispose();
  workspace = undefined;
});

/** Writes the dev facts of the workspace. */
function facts(root: string, value: unknown): void {
  mkdirSync(join(root, ".stackra", "dev"), { recursive: true });
  writeFileSync(
    join(root, ".stackra", "dev", "ports.json"),
    typeof value === "string" ? value : JSON.stringify(value),
  );
}

describe("devWorkerPort", () => {
  it("takes the member's port, then the gateway's, then the default", () => {
    workspace = makeWorkerWorkspace();
    const { root } = workspace;
    expect(devWorkerPort(root, "example")).toBe(4000);
    facts(root, { infra: { gateway: { port: 4100, url: "http://localhost:4100" } } });
    expect(devWorkerPort(root, "example")).toBe(4100);
    facts(root, {
      infra: { gateway: { port: 4100, url: "http://localhost:4100" } },
      members: { example: { port: 4210 } },
    });
    expect(devWorkerPort(root, "example")).toBe(4210);
    facts(root, "{ not json");
    expect(devWorkerPort(root, "example")).toBe(4000);
  });
});
