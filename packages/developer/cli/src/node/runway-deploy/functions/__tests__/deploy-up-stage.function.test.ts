/**
 * Stackra file contract:
 * Purpose: unit tests of `deployUpStage` (STA-3856): its plan names the deploy and the Workers it ships (the gateway
 *          first); its apply runs `stackra deploy --env <environment>` through the runner it is given, handing on the
 *          owner's production confirmation and nothing else, and reads exit 0 as done and any other as failed.
 * Boundary: test only; a fake deploy runner, so nothing is built or deployed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import type { RootRunway } from "@stackra/runway";
import type { RunwayUpContext } from "@stackra/runway/node";
import { describe, expect, it } from "@stackra/testing";

import { deployUpStage } from "#node/runway-deploy/functions/deploy-up-stage.function";

/** A context of `os` in `environment`. */
function context(environment: string, confirmation?: string): RunwayUpContext {
  return {
    repository: "/repo",
    product: "os",
    environment,
    runway: {
      version: 3,
      project: "os",
      targets: { "cloudflare-workers": { members: { identity: {}, tenancy: {} } } },
    } as unknown as RootRunway,
    production: environment === "production",
    ...(confirmation === undefined ? {} : { confirmation }),
    dnsApplied: false,
    previous: () => undefined,
    log: () => undefined,
  };
}

describe(deployUpStage, () => {
  it("plans the deploy and the Workers it ships, the gateway first", async () => {
    const stage = deployUpStage(async () => 0);

    expect(await stage.plan(context("staging"))).toEqual([
      "stackra deploy --env staging",
      "worker gateway",
      "worker identity",
      "worker tenancy",
    ]);
  });

  it("runs stackra deploy with the environment, and the owner's word in production only", async () => {
    const calls: Readonly<Record<string, string>>[] = [];
    const stage = deployUpStage(async (values) => {
      calls.push(values);
      return 0;
    });

    expect((await stage.apply(context("staging"))).status).toBe("done");
    expect((await stage.apply(context("production", "os-production"))).status).toBe("done");
    expect(calls).toEqual([{ env: "staging" }, { env: "production", confirm: "os-production" }]);
  });

  it("fails with the deploy's exit code", async () => {
    const result = await deployUpStage(async () => 1).apply(context("staging"));

    expect(result).toEqual({ status: "failed", detail: "stackra deploy --env staging exited 1" });
  });
});
