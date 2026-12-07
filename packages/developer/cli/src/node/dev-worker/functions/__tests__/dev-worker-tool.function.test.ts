/**
 * Stackra file contract:
 * Purpose: unit tests of `devWorkerTool`: `wrangler dev` on the dev config in the service folder, on this machine's
 *          address and the given port, with its state under the workspace and the scheduled route on; the database
 *          URL travels only in the Hyperdrive local variable, never in an argument; no database means no variable;
 *          the process is labelled, not named by its program.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1, 3 and 11); STA-3294 (Q10).
 */
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { devWorkerTool } from "#node/dev-worker/functions/dev-worker-tool.function";

const ROOT = "/work/acme";
const MEMBER = "/work/acme/services/example";
const URL = "postgresql://postgres:postgres@127.0.0.1:54329/postgres?sslmode=disable";

describe("devWorkerTool", () => {
  it("serves the dev config on local workerd with the database in the environment only", () => {
    const run = devWorkerTool({
      root: ROOT,
      memberRoot: MEMBER,
      port: 4100,
      database: { binding: "HYPERDRIVE", url: URL },
    });
    expect(run).toEqual({
      command: "wrangler",
      args: [
        "dev",
        "--config",
        ".stackra/worker/wrangler.dev.jsonc",
        "--ip",
        "127.0.0.1",
        "--port",
        "4100",
        "--persist-to",
        join(ROOT, ".stackra/dev/worker-state"),
        "--test-scheduled",
      ],
      cwd: MEMBER,
      env: { CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: URL },
      label: "the local Workers runtime",
    });
    expect(run.args.join(" ")).not.toContain("postgres");
  });

  it("sets no variable for a service without a database", () => {
    const run = devWorkerTool({ root: ROOT, memberRoot: MEMBER, port: 4000 });
    expect(run.env).toBeUndefined();
  });
});
