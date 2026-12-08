/**
 * Stackra file contract:
 * Purpose: unit tests of `workerDevRun`, the dev-only gate of the generated Workers boot (STA-3793): it answers only
 *          when the `stackra dev` marker, the local developer-machine platform and the `dev` environment all hold;
 *          every deployed or test isolate, a missing or unknown marker, and any environment but `dev` answer
 *          `undefined`, so a non-dev boot never seeds; `singleSession` is true for PGlite only; and with no
 *          environment passed it reads the isolate's settled one.
 * Boundary: test only; plain records stand in for the invocation's bindings, and the environment is passed in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 3); STA-3793.
 */
import { describe, expect, it } from "@stackra/testing";

import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";
import { WORKER_DEV_RUN } from "#worker/constants/worker-dev-run.constant";
import { WORKER_PLATFORM } from "#worker/constants/worker-platform.constant";
import { workerDevRun } from "#worker/functions/worker-dev-run.function";

/** The bindings `stackra dev` gives the local Worker, with the marker `value`. */
const devBindings = (value: string): Readonly<Record<string, unknown>> => ({
  [WORKER_DEV_RUN.variable]: value,
  [WORKER_PLATFORM.variable]: "local",
  STACKRA_ENVIRONMENT: "dev",
});

describe("workerDevRun", () => {
  it("answers the local dev run on PGlite with one session", () => {
    expect(workerDevRun(devBindings("pglite"), "dev")).toEqual({ singleSession: true });
  });

  it("answers the local dev run on a developer's Postgres, or with no database, with pooled sessions", () => {
    expect(workerDevRun(devBindings("postgres"), "dev")).toEqual({ singleSession: false });
    expect(workerDevRun(devBindings("none"), "dev")).toEqual({ singleSession: false });
  });

  it.each(["staging", "production", "preview", "test"] as const)(
    "never answers when the environment is %s, so that boot never seeds",
    (environment) => {
      expect(workerDevRun(devBindings("pglite"), environment)).toBeUndefined();
    },
  );

  it("never answers on a deployed platform, even with the marker and the dev environment", () => {
    const deployed = { [WORKER_DEV_RUN.variable]: "pglite", STACKRA_ENVIRONMENT: "dev" };
    expect(workerDevRun(deployed, "dev")).toBeUndefined();
  });

  it("never answers on the workerd test harness platform", () => {
    const harness = { ...devBindings("pglite"), [WORKER_PLATFORM.variable]: "test" };
    expect(workerDevRun(harness, "dev")).toBeUndefined();
  });

  it("never answers without the marker, or with a value stackra dev does not write", () => {
    const unmarked = { [WORKER_PLATFORM.variable]: "local", STACKRA_ENVIRONMENT: "dev" };
    expect(workerDevRun(unmarked, "dev")).toBeUndefined();
    expect(workerDevRun(devBindings("yes"), "dev")).toBeUndefined();
    expect(workerDevRun(devBindings(""), "dev")).toBeUndefined();
    expect(
      workerDevRun({ ...devBindings("pglite"), [WORKER_DEV_RUN.variable]: 1 }, "dev"),
    ).toBeUndefined();
  });

  it("reads the isolate's settled environment when none is passed", () => {
    const before = PLATFORM_ENVIRONMENT_HOST.settled;
    try {
      PLATFORM_ENVIRONMENT_HOST.settled = "dev";
      expect(workerDevRun(devBindings("pglite"))).toEqual({ singleSession: true });
      PLATFORM_ENVIRONMENT_HOST.settled = "staging";
      expect(workerDevRun(devBindings("pglite"))).toBeUndefined();
    } finally {
      PLATFORM_ENVIRONMENT_HOST.settled = before;
    }
  });
});
