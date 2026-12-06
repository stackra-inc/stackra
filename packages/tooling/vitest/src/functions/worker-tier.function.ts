/**
 * Stackra file contract:
 * Purpose: `workerTier(config)`, which narrows a member's own vitest config to the `worker` tier (`WORKER_TESTS`), so
 *          `test:worker` keeps the member's preset, aliases and generated setup and runs only the `.worker.test.ts`
 *          files, each driving real workerd through Miniflare from Node (`startWorkerHarness`).
 * Boundary: returns a new config; it runs no tests. Replaces `include` and `exclude` outright (mergeConfig would
 *           concatenate the unit tier's exclude of `*.worker.test.ts`). Files run one after another in forked
 *           processes in the Node environment: each file starts one workerd and one database fixture, which must not
 *           starve a runner. A config built from `projects` is not narrowed. `@cloudflare/vitest-pool-workers` is not
 *           used: its peer range is Vitest 4 and the repository is on Vitest 5 (ADR 0542 decision 10).
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11); ADR 0182 (decision 1: test tiers); ADR 0022 (test placement).
 */
import { configDefaults, type ViteUserConfig as UserConfig } from "vitest/config";

import { WORKER_TESTS } from "../constants/worker-tests.constant.ts";

/** How long one worker test may take: a bundle, a workerd start and real database round trips. */
const WORKER_TEST_TIMEOUT_MS = 120_000;

/**
 * The member's config, running the `worker` tier only.
 *
 * @example
 * // .stackra/vitest.worker.config.ts
 * import config from "./vitest.config";
 * export default workerTier(config);
 */
export function workerTier(config: UserConfig): UserConfig {
  return {
    ...config,
    test: {
      ...config.test,
      include: [...WORKER_TESTS],
      exclude: [...configDefaults.exclude],
      // One workerd and one database fixture per file: files run one after another, in forks, on Node.
      fileParallelism: false,
      pool: "forks",
      environment: "node",
      testTimeout: WORKER_TEST_TIMEOUT_MS,
      hookTimeout: WORKER_TEST_TIMEOUT_MS,
    },
  };
}
