/**
 * Stackra file contract:
 * Purpose: unit tests of `devServiceRuntime`: a workspace whose root runway sends dev services to `cloudflare-workers`
 *          runs them on Workers from the root and from a member, a member's own runway can take it back, and a
 *          workspace without the line (or without a runway) keeps the engine.
 * Boundary: test only; reads a temporary workspace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 2); STA-3294 (Q10).
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { devServiceRuntime } from "#node/dev-worker/functions/dev-service-runtime.function";

import { makeWorkerWorkspace, type WorkerWorkspace } from "./fixtures/dev-worker-workspace.fixture";

let workspace: WorkerWorkspace | undefined;

afterEach(() => {
  workspace?.dispose();
  workspace = undefined;
});

describe("devServiceRuntime", () => {
  it("runs on Workers when the root's dev environment sends services there", () => {
    workspace = makeWorkerWorkspace();
    expect(devServiceRuntime(workspace.root)).toBe("worker");
    expect(devServiceRuntime(workspace.member)).toBe("worker");
  });

  it("lets a member's runway keep its service on the engine", () => {
    workspace = makeWorkerWorkspace();
    writeFileSync(
      join(workspace.member, "runway.yaml"),
      "environments:\n  dev:\n    destinations:\n      services: compose\n",
    );
    expect(devServiceRuntime(workspace.member)).toBe("engine");
  });

  it("keeps the engine without the dev line or without a runway", () => {
    workspace = makeWorkerWorkspace("compose");
    expect(devServiceRuntime(workspace.member)).toBe("engine");
    writeFileSync(join(workspace.root, "runway.yaml"), "::: not yaml :::\n  - [");
    expect(devServiceRuntime(workspace.member)).toBe("engine");
  });
});
