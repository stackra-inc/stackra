/**
 * Stackra file contract:
 * Purpose: proves the `worker` tier (ADR 0542): `workerTier` keeps the member's own settings and replaces the unit
 *          tier's include and exclude with the worker globs (the generated `.stackra/tests` folder included), one file
 *          at a time in forks on Node; `servicePreset`'s unit project leaves worker tests out; and `workerTestDatabase`
 *          reads the direct and pooled URLs, falls back to the testbed host, and answers `undefined` with no database.
 * Boundary: test only; reads config objects and a plain env object, runs no project and starts no workerd.
 * Runtime: node (vitest)
 * Governing contract: ADR 0542 (decisions 10 and 11); ADR 0182 (decision 1).
 */
import { describe, expect, it } from "vitest";

import { servicePreset } from "../index.ts";
import { WORKER_TESTS, workerTestDatabase, workerTier } from "../worker.ts";

describe("workerTier", () => {
  it("runs only the worker tier, one file at a time in forks on Node, and keeps the member's setup", () => {
    const config = workerTier({
      root: "/svc",
      test: {
        include: ["src/**/__tests__/**/*.test.ts"],
        exclude: ["**/*.{int,contract,worker,e2e,load}.test.ts"],
        setupFiles: [".stackra/vitest.setup.ts"],
      },
    });
    expect(config.root).toBe("/svc");
    expect(config.test?.setupFiles).toEqual([".stackra/vitest.setup.ts"]);
    expect(config.test?.include).toEqual([...WORKER_TESTS]);
    expect(config.test?.include).toContain(".stackra/tests/**/*.worker.test.ts");
    expect(config.test?.exclude).not.toContain("**/*.{int,contract,worker,e2e,load}.test.ts");
    expect(config.test?.fileParallelism).toBe(false);
    expect(config.test?.pool).toBe("forks");
    expect(config.test?.environment).toBe("node");
  });

  it("is left out of a service's unit project", () => {
    const projects = (servicePreset({ root: "/svc" }).test?.projects ?? []) as {
      test: { name?: string; exclude?: string[] };
    }[];
    const unit = projects.find((project) => project.test.name === "unit");
    for (const glob of WORKER_TESTS) expect(unit?.test.exclude).toContain(glob);
  });
});

describe("workerTestDatabase", () => {
  it("reads the direct and pooled URLs", () => {
    expect(
      workerTestDatabase({
        STACKRA_WORKER_TEST_DATABASE_URL: "postgres://postgres@localhost:5432/app",
        STACKRA_WORKER_TEST_POOLED_URL: "postgres://postgres@localhost:6432/app",
      }),
    ).toEqual({
      direct: "postgres://postgres@localhost:5432/app",
      pooled: "postgres://postgres@localhost:6432/app",
      transactionPool: true,
    });
  });

  it("falls back to the testbed host with no pool, and answers undefined with no database", () => {
    expect(workerTestDatabase({ TESTBED_POSTGRES_HOST: "10.0.0.5" })).toEqual({
      direct: "postgres://postgres@10.0.0.5:5432/postgres",
      pooled: "postgres://postgres@10.0.0.5:5432/postgres",
      transactionPool: false,
    });
    expect(workerTestDatabase({})).toBeUndefined();
  });
});
