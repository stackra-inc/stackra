/**
 * Stackra file contract:
 * Purpose: unit tests of `WranglerWorkerSecretsDriver` (STA-3586): a write runs `pnpm exec wrangler secret put <name>
 *          --name <worker>` in its folder with the value on standard input only; a malformed Worker or secret name is
 *          refused before anything runs; a failed wrangler run is refused naming the Worker and the secret, never the
 *          value or wrangler's output.
 * Boundary: test only; the command runner is replaced, so no wrangler runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 8); ADR 0173; STA-3586.
 */
import { describe, expect, it } from "@stackra/testing";

import { WranglerWorkerSecretsDriver } from "#node/drivers/wrangler-worker-secrets.driver";

/** The key file; it must reach only standard input. */
const VALUE = '{"keyId":"k1","key":"PRIVATE"}';

describe(WranglerWorkerSecretsDriver, () => {
  it("puts the secret with the value on standard input only", async () => {
    const runs: unknown[] = [];
    const secrets = new WranglerWorkerSecretsDriver();
    secrets.cwd = "/work";
    secrets.run = async (command, args, options) => {
      runs.push({ command, args, options });
      return "";
    };
    await secrets.write("payments-production", "IDENTITY_SERVICE_ACCOUNT_KEY", VALUE);

    expect(runs).toEqual([
      {
        command: "pnpm",
        args: [
          "exec",
          "wrangler",
          "secret",
          "put",
          "IDENTITY_SERVICE_ACCOUNT_KEY",
          "--name",
          "payments-production",
        ],
        options: { cwd: "/work", input: VALUE },
      },
    ]);
  });

  it("refuses a malformed name before running, and a failed run without the value", async () => {
    const secrets = new WranglerWorkerSecretsDriver();
    let ran = false;
    secrets.run = async () => {
      ran = true;
      throw new Error(`wrangler echoed ${VALUE}`);
    };
    await expect(secrets.write("Payments Production", "KEY", VALUE)).rejects.toThrow(
      "wrangler secret put: Payments Production is not a Worker name or KEY is not a secret name",
    );
    expect(ran).toBe(false);
    const failure = await secrets
      .write("payments-production", "KEY", VALUE)
      .catch((error: unknown) => error);
    expect(String(failure)).toContain("wrangler secret put KEY --name payments-production failed");
    expect(String(failure)).not.toContain("PRIVATE");
    expect((failure as Error).cause).toBeUndefined();
  });
});
