/**
 * Stackra file contract:
 * Purpose: unit tests of `workerVarsOf`: a target var left unset is refused naming it; an optional var passes empty;
 *          the member runway's literal vars pass as written and its `ref:` vars from the job's environment; a dev
 *          origin is refused outside dev; a target var wins over a runway var; and a required config name the code
 *          reads that no var, secret or store binding passes is a warning naming it.
 * Boundary: test only; pure, over an in-memory `DeployRunways`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3696.
 */
import { describe, expect, it } from "@stackra/testing";

import { workerVarsOf } from "#node/functions/worker-vars-of.function";
import type { DeployRunways } from "#node/types/deploy-runways.type";

/** A repository whose `workers/platform` runway declares vars, and whose manifest declares config names. */
const RUNWAYS: DeployRunways = {
  root: {},
  members: [
    {
      member: "platform",
      folder: "workers",
      env: [
        { name: "PLATFORM_REVIEW_EMAIL", kind: "config", required: true },
        { name: "PLATFORM_PAGE_SIZE", kind: "config", required: false },
        { name: "PLATFORM_API_KEY", kind: "secret", required: true },
        {
          name: "PLATFORM_STAGING_ONLY",
          kind: "config",
          required: true,
          environments: ["staging"],
        },
      ],
      runway: {
        environments: {
          production: {
            vars: {
              PLATFORM_HOST: "app.example.test",
              PLATFORM_RETRIES: 3,
              PLATFORM_RELEASE: "ref:releases/current",
              PLATFORM_DEV_ORIGIN: { "from-port": "gateway" },
              PLATFORM_OWN_ORIGIN: "from-port",
            },
          },
        },
      },
    },
  ],
};

/** The input for the platform member in production, with `overrides`. */
function input(overrides: Partial<Parameters<typeof workerVarsOf>[0]> = {}) {
  return {
    key: "platform",
    path: "workers/platform",
    vars: [],
    optionalVars: [],
    passedElsewhere: [],
    environment: "production",
    runways: RUNWAYS,
    env: { PLATFORM_RELEASE: "2026.12.8" },
    ...overrides,
  };
}

describe(workerVarsOf, () => {
  /** The declared config reaches the upload: literals as written, a ref: value from the job's environment. */
  it("passes the runway's vars, resolving a ref: value from the job's environment", () => {
    const result = workerVarsOf(input());
    expect(result.values).toEqual([
      ["PLATFORM_HOST", "app.example.test"],
      ["PLATFORM_RELEASE", "2026.12.8"],
      ["PLATFORM_RETRIES", "3"],
    ]);
    // A dev origin has no value in production: a reference, and the bare `from-port` string, never passed as a literal.
    expect(result.issues).toEqual([
      {
        path: "workers/platform/runway.yaml environments.production.vars.PLATFORM_DEV_ORIGIN",
        message: expect.stringContaining("names a dev origin, which has no value in production"),
      },
      {
        path: "workers/platform/runway.yaml environments.production.vars.PLATFORM_OWN_ORIGIN",
        message: expect.stringContaining("names a dev origin, which has no value in production"),
      },
    ]);
  });

  /** A ref: value the job does not hold stops the deploy, naming the variable. */
  it("refuses a ref: var the job's environment does not hold", () => {
    const result = workerVarsOf(input({ env: {} }));
    expect(result.issues.map((issue) => issue.path)).toContain(
      "workers/platform/runway.yaml environments.production.vars.PLATFORM_RELEASE",
    );
  });

  /** A target var unset or empty is refused; set, it wins over the runway's value of the same name. */
  it("refuses an unset target var and lets a set one win over the runway", () => {
    const unset = workerVarsOf(input({ vars: ["PLATFORM_REVIEW_EMAIL"] }));
    expect(unset.issues).toContainEqual({
      path: "targets.cloudflare-workers.members.platform.vars",
      message: expect.stringContaining("Set PLATFORM_REVIEW_EMAIL in the deploy job's environment"),
    });

    const set = workerVarsOf(
      input({
        vars: ["PLATFORM_HOST"],
        env: { PLATFORM_RELEASE: "2026.12.8", PLATFORM_HOST: "override.example.test" },
      }),
    );
    expect(set.values).toContainEqual(["PLATFORM_HOST", "override.example.test"]);
  });

  /** An optional var passes empty: empty is its real value. */
  it("passes an optional var empty", () => {
    const result = workerVarsOf(input({ optionalVars: ["PLATFORM_READ_ONLY"] }));
    expect(result.values).toContainEqual(["PLATFORM_READ_ONLY", ""]);
    expect(result.issues.map((issue) => issue.message).join(" ")).not.toContain(
      "PLATFORM_READ_ONLY",
    );
  });

  /** The keys the code reads against the keys passed: only a required config name of this environment, passed nowhere. */
  it("warns on a required config name the deploy passes nowhere", () => {
    const result = workerVarsOf(input());
    expect(result.warnings).toEqual([
      expect.stringContaining(
        "the code reads PLATFORM_REVIEW_EMAIL (required config in workers/platform/stackra.manifest.json)",
      ),
    ]);
    const passed = workerVarsOf(input({ passedElsewhere: ["PLATFORM_REVIEW_EMAIL"] }));
    expect(passed.warnings).toEqual([]);
  });

  /** Without runways only the target's vars are read. */
  it("reads only the target vars without runways", () => {
    const result = workerVarsOf(
      input({ runways: undefined, vars: ["A_VAR"], env: { A_VAR: "a" } }),
    );
    expect(result).toEqual({ values: [["A_VAR", "a"]], issues: [], warnings: [] });
  });
});
