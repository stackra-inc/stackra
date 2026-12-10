/**
 * Stackra file contract:
 * Purpose: unit tests of `runwayUpStages` and its wired stages (STA-3856): the twelve stages come in
 *          `RUNWAY_UP_STAGE_NAMES` order, G1 to G6 are placeholders that answer "not available in this version", the
 *          deploy of the runway binary alone needs `stackra runway up`, and `overrides` replaces a stage by name; the
 *          data stage reads the data step's report (stop, nothing to do, applied, still different after apply); the
 *          smoke stage asks each gateway probe again until it answers 2xx and fails naming the URL when it never does.
 * Boundary: test only; memory drivers, a fake data step and the memory probe: nothing reaches a cloud, cluster or IdP.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { RUNWAY_UP_STAGE_NAMES } from "#core/constants/runway-up-stage-names.constant";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayUpContext } from "#core/types/runway-up-context.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import { MemoryGatewayProbeDriver } from "#node/drivers/memory-gateway-probe.driver";
import { MemoryServiceAccountsDriver } from "#node/drivers/memory-service-accounts.driver";
import { MemoryVaultWriterDriver } from "#node/drivers/memory-vault-writer.driver";
import { dataUpStage } from "#node/functions/data-up-stage.function";
import { runwayUpStages } from "#node/functions/runway-up-stages.function";
import { smokeUpStage } from "#node/functions/smoke-up-stage.function";
import type { DeployDataReport } from "#node/types/deploy-data-report.type";

/** A staging context of `os` over `runway`. */
function context(runway: Partial<RootRunway> = {}): RunwayUpContext {
  return {
    repository: "/repo",
    product: "os",
    environment: "staging",
    runway: { version: 3, project: "os", ...runway } as RootRunway,
    production: false,
    dnsApplied: false,
    previous: () => undefined,
    log: () => undefined,
  };
}

/** The gateway on api.os.staging.figentra.com in staging. */
const WORKERS = {
  targets: {
    "cloudflare-workers": {
      gateway: {
        name: "os-gateway-{environment}",
        environments: { staging: { customDomains: ["api.os.staging.figentra.com"] } },
      },
      members: { identity: { path: "services/identity", service: {} } },
    },
  },
} as unknown as Partial<RootRunway>;

describe(runwayUpStages, () => {
  const deps = {
    accounts: new MemoryServiceAccountsDriver(),
    secrets: new MemoryVaultWriterDriver(),
    probe: new MemoryGatewayProbeDriver(),
  };

  it("builds the twelve stages in order, with G1 to G6 as placeholders", async () => {
    const stages = runwayUpStages(deps);

    expect(stages.map((stage) => stage.name)).toEqual([...RUNWAY_UP_STAGE_NAMES]);
    expect(
      stages.filter((stage) => !stage.available).map((stage) => `${stage.name}:${stage.gap ?? ""}`),
    ).toEqual([
      "runner:G6",
      "vault:G4",
      "secrets:G3",
      "compose:G1",
      "identity:G2",
      "resources:G5",
      "deploy:",
    ]);
    const vault = await stages[1]?.apply(context());
    expect(vault).toEqual({
      status: "unavailable",
      detail: "not available in this version: runway vault ensure (G4) has not landed",
    });
    expect((await stages[10]?.apply(context()))?.detail).toContain("stackra runway up");
  });

  it("puts an override in place of the built stage", () => {
    const vault = {
      ...(runwayUpStages(deps)[1] as RunwayUpStage),
      available: true,
      title: "landed",
    };
    expect(runwayUpStages({ ...deps, overrides: { vault } })[1]?.title).toBe("landed");
  });
});

/** One data target's outcome with `status`. */
const outcome = (status: "applied" | "unchanged" | "waiting") => ({
  target: "staging/data/eu-main",
  cluster: "eu-main",
  resources: ["os-identity"],
  status,
  detail: status,
});

/** A data stage over a step that answers `apply` then `verify`. */
function dataStageOver(apply: DeployDataReport, verify: DeployDataReport = { outcomes: [] }) {
  const asked: boolean[] = [];
  const step = async ({ dryRun }: { readonly dryRun: boolean }) => {
    asked.push(dryRun);
    return dryRun ? verify : apply;
  };
  return { stage: dataUpStage(step as never), asked };
}

describe(dataUpStage, () => {
  it("fails on the step's stop, skips with no target, and is done after an apply that verifies", async () => {
    expect(
      (await dataStageOver({ outcomes: [], stop: "the plan is refused" }).stage.apply(context()))
        .status,
    ).toBe("failed");
    expect((await dataStageOver({ outcomes: [] }).stage.apply(context())).status).toBe("skipped");

    const { stage: data, asked } = dataStageOver(
      { outcomes: [outcome("applied")] },
      { outcomes: [outcome("unchanged")] },
    );
    const applied = await data.apply(context());
    expect(applied).toMatchObject({ status: "done", names: ["staging/data/eu-main"] });
    expect((await data.verify(context())).status).toBe("done");
    expect(asked).toEqual([false, true]);
  });

  it("fails its verify when a target still differs", async () => {
    const { stage: data } = dataStageOver(
      { outcomes: [outcome("applied")] },
      { outcomes: [outcome("waiting")] },
    );
    expect((await data.verify(context())).detail).toContain("staging/data/eu-main");
  });
});

describe(smokeUpStage, () => {
  it("asks again until a probe answers 2xx", async () => {
    const probe = new MemoryGatewayProbeDriver();
    probe.statuses.set("https://api.os.staging.figentra.com/healthz", 200);
    let readyz = 0;
    probe.status = async (url: string) => {
      probe.asked.push(url);
      if (url.endsWith("/readyz")) return (readyz += 1) < 3 ? 503 : 200;
      return probe.statuses.get(url) ?? 404;
    };
    const stage = smokeUpStage({ probe, smokeAttempts: 5, sleep: async () => undefined });

    expect(await stage.plan(context(WORKERS))).toEqual([
      "https://api.os.staging.figentra.com/healthz",
      "https://api.os.staging.figentra.com/readyz",
    ]);
    expect((await stage.apply(context(WORKERS))).status).toBe("done");
    expect(probe.asked.filter((url) => url.endsWith("/readyz"))).toHaveLength(3);
  });

  it("fails naming the URL when a probe never answers 2xx, and skips without an API host", async () => {
    const probe = new MemoryGatewayProbeDriver();
    const stage = smokeUpStage({ probe, smokeAttempts: 2, sleep: async () => undefined });
    const failed = await stage.apply(context(WORKERS));

    expect(failed.status).toBe("failed");
    expect(failed.detail).toContain("https://api.os.staging.figentra.com/healthz → 404");
    expect(probe.asked).toHaveLength(4);
    expect((await stage.apply(context())).status).toBe("skipped");
  });
});
