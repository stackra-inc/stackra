/**
 * Stackra file contract:
 * Purpose: unit tests of `devWorkerPort`: the member's own dev port first (looked up by its folder name), then the
 *          gateway port of the dev facts, then the default when there are no facts or they do not parse; and two
 *          generated services without their own port get the gateway port and the next one, in runway order, so a
 *          root `stackra dev` never starts two Workers on one port.
 * Boundary: test only; reads a temporary workspace.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296 (decision 1); STA-3294 (Q10).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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

  it("gives each generated service without its own port the next port after the gateway", () => {
    workspace = makeWorkerWorkspace();
    const { root } = workspace;
    // A second generated service listed before the example, whose key differs from its folder name.
    const runway = readFileSync(join(root, "runway.yaml"), "utf8").replace(
      "      example:\n",
      "      billing-api:\n        path: services/billing\n        service:\n          hyperdrive: { id: BILLING_HYPERDRIVE_ID }\n      example:\n",
    );
    writeFileSync(join(root, "runway.yaml"), runway);
    facts(root, { infra: { gateway: { port: 4100, url: "http://localhost:4100" } } });
    expect(devWorkerPort(root, "billing-api")).toBe(4100);
    expect(devWorkerPort(root, "example")).toBe(4101);
    // A service with its own dev port (keyed by folder in the facts) leaves the gateway range to the others.
    facts(root, {
      infra: { gateway: { port: 4100, url: "http://localhost:4100" } },
      members: { billing: { port: 4300 } },
    });
    expect(devWorkerPort(root, "billing-api")).toBe(4300);
    expect(devWorkerPort(root, "example")).toBe(4100);
  });
});
