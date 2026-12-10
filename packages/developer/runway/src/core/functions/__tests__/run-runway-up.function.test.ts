/**
 * Stackra file contract:
 * Purpose: unit tests of `runRunwayUp` (STA-3856) over fake stages and the memory resume store: stages run in
 *          `RUNWAY_UP_STAGE_NAMES` order, apply then verify; the run stops at the first failure, keeps it as the resume
 *          point and the next run resumes from it; `--from` and `--only` pick the start; a plan run lists names and
 *          writes no state; a placeholder stops the run unless `--skip-unavailable`; a stage that waits (DNS) exits 3;
 *          production needs `--confirm <product>-production`; a thrown error is the stage's failure; a bad stage list
 *          or both `--from` and `--only` are refused.
 * Boundary: test only; fake stages and an in-test memory store, nothing reaches a cloud, vault or IdP.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { RUNWAY_UP_STAGE_NAMES } from "#core/constants/runway-up-stage-names.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { runRunwayUp } from "#core/functions/run-runway-up.function";
import { unavailableStage } from "#core/functions/unavailable-stage.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayUpOptions } from "#core/types/runway-up-options.type";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStageResult } from "#core/types/runway-up-stage-result.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import { RunwayUpStateStore } from "#core/ports/runway-up-state-store.port";
import type { RunwayUpState } from "#core/types/runway-up-state.type";

/** Resume states in a map, every write kept (the node entry's memory driver does the same; core imports no node). */
class MemoryRunwayUpStateStoreDriver extends RunwayUpStateStore {
  readonly states = new Map<string, RunwayUpState>();

  readonly writes: RunwayUpState[] = [];

  override async read(product: string, environment: string): Promise<RunwayUpState | undefined> {
    return this.states.get(`${product}-${environment}`);
  }

  override async write(state: RunwayUpState): Promise<void> {
    this.states.set(`${state.product}-${state.environment}`, state);
    this.writes.push(state);
  }
}

/** A fake stage that records its calls in `calls` and answers `result` from apply. */
function fake(
  name: RunwayUpStageName,
  calls: string[],
  result: RunwayUpStageResult | (() => RunwayUpStageResult) = { status: "done", detail: "ok" },
): RunwayUpStage {
  return {
    name,
    title: `the ${name} stage`,
    available: true,
    plan: async () => {
      calls.push(`plan ${name}`);
      return [`${name}-thing`];
    },
    apply: async () => {
      calls.push(`apply ${name}`);
      return typeof result === "function" ? result() : result;
    },
    verify: async () => {
      calls.push(`verify ${name}`);
      return { status: "done", detail: "" };
    },
  };
}

/** Every stage as a passing fake, with `overrides` put in by name. */
function stages(
  calls: string[],
  overrides: Partial<Record<RunwayUpStageName, RunwayUpStage>> = {},
): RunwayUpStage[] {
  return RUNWAY_UP_STAGE_NAMES.map((name) => overrides[name] ?? fake(name, calls));
}

/** The options of a staging run of `os`. */
function options(
  rest: Partial<RunwayUpOptions> & Pick<RunwayUpOptions, "stages">,
  store = new MemoryRunwayUpStateStoreDriver(),
): RunwayUpOptions {
  return {
    store,
    plan: false,
    now: () => new Date("2026-12-09T10:00:00Z"),
    context: {
      repository: "/repo",
      product: "os",
      environment: "staging",
      runway: { version: 3, project: "os" } as unknown as RootRunway,
      production: false,
      dnsApplied: false,
      log: () => undefined,
    },
    ...rest,
  };
}

describe(runRunwayUp, () => {
  it("runs every stage in order, apply then verify, and ends with exit 0", async () => {
    const calls: string[] = [];
    const store = new MemoryRunwayUpStateStoreDriver();
    const report = await runRunwayUp(options({ stages: stages(calls) }, store));

    expect(report.exitCode).toBe(0);
    expect(report.stoppedAt).toBeUndefined();
    expect(calls.filter((call) => call.startsWith("apply "))).toEqual(
      RUNWAY_UP_STAGE_NAMES.map((name) => `apply ${name}`),
    );
    expect(calls.slice(0, 2)).toEqual(["apply runner", "verify runner"]);
    expect(report.rows.map((row) => row.status)).toEqual(RUNWAY_UP_STAGE_NAMES.map(() => "done"));
    expect(store.writes).toHaveLength(RUNWAY_UP_STAGE_NAMES.length);
    expect(store.states.get("os-staging")?.stoppedAt).toBeUndefined();
  });

  it("stops at the first failure, keeps it, and the next run resumes from it", async () => {
    const calls: string[] = [];
    let failing = true;
    const data = fake("data", calls, () =>
      failing
        ? { status: "failed", detail: "cluster eu-main did not answer" }
        : { status: "done", detail: "ok" },
    );
    const store = new MemoryRunwayUpStateStoreDriver();
    const first = await runRunwayUp(options({ stages: stages(calls, { data }) }, store));

    expect(first.exitCode).toBe(1);
    expect(first.stoppedAt).toBe("data");
    expect(first.next).toContain("resumes from data");
    expect(calls).not.toContain("apply resources");
    expect(first.rows.find((row) => row.stage === "resources")?.status).toBe("pending");
    expect(store.states.get("os-staging")?.stoppedAt).toBe("data");

    calls.length = 0;
    failing = false;
    const second = await runRunwayUp(options({ stages: stages(calls, { data }) }, store));

    expect(second.exitCode).toBe(0);
    expect(calls[0]).toBe("apply data");
    expect(calls).not.toContain("apply runner");
    expect(second.rows.find((row) => row.stage === "runner")?.status).toBe("kept");
    expect(store.states.get("os-staging")?.stoppedAt).toBeUndefined();
  });

  it("starts at --from and runs only --only", async () => {
    const calls: string[] = [];
    await runRunwayUp(options({ stages: stages(calls), from: "principals" }));
    expect(calls.filter((call) => call.startsWith("apply "))).toEqual([
      "apply principals",
      "apply secrets-sync",
      "apply deploy",
      "apply smoke",
    ]);

    calls.length = 0;
    const only = await runRunwayUp(options({ stages: stages(calls), only: "smoke" }));
    expect(calls).toEqual(["apply smoke", "verify smoke"]);
    expect(only.rows.filter((row) => row.status !== "pending").map((row) => row.stage)).toEqual([
      "smoke",
    ]);
  });

  it("keeps the earlier resume point after an --only run of another stage", async () => {
    const calls: string[] = [];
    const store = new MemoryRunwayUpStateStoreDriver();
    const dns = fake("dns", calls, { status: "waiting", detail: "1 record waits" });
    await runRunwayUp(options({ stages: stages(calls, { dns }) }, store));
    await runRunwayUp(options({ stages: stages(calls, { dns }), only: "smoke" }, store));

    expect(store.states.get("os-staging")?.stoppedAt).toBe("dns");
  });

  it("lists names in a plan run, calls no apply and writes no state", async () => {
    const calls: string[] = [];
    const store = new MemoryRunwayUpStateStoreDriver();
    const lines: string[] = [];
    const vault = unavailableStage("vault", "vault", "G4", "runway vault ensure");
    const base = options({ stages: stages(calls, { vault }), plan: true }, store);
    const report = await runRunwayUp({
      ...base,
      context: { ...base.context, log: (line) => lines.push(line) },
    });

    expect(report.mode).toBe("plan");
    expect(report.exitCode).toBe(0);
    expect(calls.some((call) => call.startsWith("apply "))).toBe(false);
    expect(store.writes).toHaveLength(0);
    expect(lines).toContain("  data-thing");
    expect(report.rows.find((row) => row.stage === "vault")?.status).toBe("unavailable");
    expect(report.rows.find((row) => row.stage === "data")?.names).toEqual(["data-thing"]);
  });

  it("stops at a placeholder, or records it and goes on with --skip-unavailable", async () => {
    const calls: string[] = [];
    const vault = unavailableStage("vault", "vault", "G4", "runway vault ensure");
    const store = new MemoryRunwayUpStateStoreDriver();
    const stopped = await runRunwayUp(options({ stages: stages(calls, { vault }) }, store));

    expect(stopped.exitCode).toBe(1);
    expect(stopped.stoppedAt).toBe("vault");
    expect(stopped.rows[1]?.detail).toContain("not available in this version");
    expect(calls).not.toContain("apply secrets");

    calls.length = 0;
    const skipped = await runRunwayUp(
      options({ stages: stages(calls, { vault }), skipUnavailable: true, from: "runner" }, store),
    );
    expect(calls).toContain("apply smoke");
    expect(skipped.exitCode).toBe(1);
    expect(skipped.stoppedAt).toBe("vault");
    expect(store.states.get("os-staging")?.stoppedAt).toBe("vault");
  });

  it("exits 3 when a stage waits for the owner", async () => {
    const calls: string[] = [];
    const dns = fake("dns", calls, { status: "waiting", detail: "2 records wait for the owner" });
    const report = await runRunwayUp(options({ stages: stages(calls, { dns }) }));

    expect(report.exitCode).toBe(3);
    expect(report.stoppedAt).toBe("dns");
    expect(report.next).toContain("--dns-applied");
    expect(calls).not.toContain("apply compose");
  });

  it("refuses production without the owner's word, and runs it with --confirm <product>-production", async () => {
    const calls: string[] = [];
    const base = options({ stages: stages(calls) });
    const production = { ...base.context, environment: "production", production: true };

    await expect(runRunwayUp({ ...base, context: production })).rejects.toThrow(
      RunwayUnresolvedError,
    );
    await expect(
      runRunwayUp({ ...base, context: { ...production, confirmation: "os-staging" } }),
    ).rejects.toThrow("--confirm os-production");
    expect(calls).toEqual([]);

    // A plan changes nothing, so it needs no confirmation.
    expect((await runRunwayUp({ ...base, plan: true, context: production })).exitCode).toBe(0);
    const report = await runRunwayUp({
      ...base,
      context: { ...production, confirmation: "os-production" },
    });
    expect(report.exitCode).toBe(0);
  });

  it("reads a thrown error as the stage's failure", async () => {
    const calls: string[] = [];
    const principals: RunwayUpStage = {
      ...fake("principals", calls),
      apply: async () => {
        throw new Error("outside a proved CI job");
      },
    };
    const report = await runRunwayUp(options({ stages: stages(calls, { principals }) }));

    expect(report.stoppedAt).toBe("principals");
    expect(report.rows.find((row) => row.stage === "principals")?.detail).toBe(
      "outside a proved CI job",
    );
  });

  it("refuses a stage list out of order, and --from with --only", async () => {
    const calls: string[] = [];
    await expect(runRunwayUp(options({ stages: [...stages(calls)].reverse() }))).rejects.toThrow(
      RunwayInvalidError,
    );
    await expect(
      runRunwayUp(options({ stages: stages(calls), from: "data", only: "smoke" })),
    ).rejects.toThrow(RunwayInvalidError);
  });
});
