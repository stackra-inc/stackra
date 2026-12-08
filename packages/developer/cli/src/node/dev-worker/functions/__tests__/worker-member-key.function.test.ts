/**
 * Stackra file contract:
 * Purpose: unit tests of `workerMemberKey`: the key of the generated Workers member at the service's path (also when
 *          the path is written `services/example/` or `./services/example`, as Runway's export reads it), and a usage
 *          error naming the fix for a folder with no such member (or one without a `service` block).
 * Boundary: test only; reads a temporary workspace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 2); STA-3294 (Q10).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { workerMemberKey } from "#node/dev-worker/functions/worker-member-key.function";
import { CliUsageError } from "#node/errors/cli-usage.error";

import { makeWorkerWorkspace, type WorkerWorkspace } from "./fixtures/dev-worker-workspace.fixture";

let workspace: WorkerWorkspace | undefined;

afterEach(() => {
  workspace?.dispose();
  workspace = undefined;
});

describe("workerMemberKey", () => {
  it("finds the generated member by its path", () => {
    workspace = makeWorkerWorkspace();
    expect(workerMemberKey(workspace.root, workspace.member)).toBe("example");
  });

  it("finds it when the path has a trailing slash or a leading ./, as the export reads it", () => {
    workspace = makeWorkerWorkspace();
    const { root, member } = workspace;
    const file = join(root, "runway.yaml");
    const original = readFileSync(file, "utf8");
    for (const path of ["services/example/", "./services/example"]) {
      writeFileSync(file, original.replace("path: services/example", `path: ${path}`));
      expect(workerMemberKey(root, member)).toBe("example");
    }
  });

  it("refuses a folder with no generated Workers member, naming the fix", () => {
    workspace = makeWorkerWorkspace();
    const { root } = workspace;
    // `apps/web` is listed, but with no `service` block it is not a generated service.
    for (const folder of [join(root, "apps", "web"), join(root, "services", "billing")]) {
      expect(() => workerMemberKey(root, folder)).toThrow(CliUsageError);
      expect(() => workerMemberKey(root, folder)).toThrow(/targets\.cloudflare-workers member/);
    }
  });
});
