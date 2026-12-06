/**
 * Stackra file contract:
 * Purpose: the table test of `isWorkerLoadable`: `.`, `/contracts` and `/worker` always load; `/node` and `/server`
 *          only with `worker` in `runtimes`; `/react`, `/native`, `/desktop`, `/browser`, `/testing` and any unknown
 *          entry never; a member's own `#core`, `#contracts`, `#config`, `#modules`, `#src` and `#stackra` imports
 *          count as `.`, its own `#node` as `/node`.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5).
 */
import { describe, expect, it } from "@stackra/testing";

import { isWorkerLoadable } from "#core/functions/is-worker-loadable.function";

/** `[specifier, runtimes, expected]` rows. */
const TABLE: readonly (readonly [string, readonly string[] | undefined, boolean])[] = [
  ["@stackra/queue", undefined, true],
  ["@stackra/queue/contracts", undefined, true],
  ["@stackra/queue/worker", undefined, true],
  ["@stackra/queue/node", undefined, false],
  ["@stackra/queue/node", ["node"], false],
  ["@stackra/queue/node", ["node", "worker"], true],
  ["@stackra/app/server", undefined, false],
  ["@stackra/app/server", ["node"], false],
  ["@stackra/app/server", ["node", "worker"], true],
  ["@stackra/identity/react", ["node", "worker"], false],
  ["@stackra/identity/react", undefined, false],
  ["@stackra/identity/native", undefined, false],
  ["@stackra/identity/desktop", undefined, false],
  ["@stackra/storage/browser", undefined, false],
  ["@stackra/database/testing", undefined, false],
  ["@stackra/queue/whatever", undefined, false],
  ["zod", undefined, true],
  ["#core/drivers/memory-notes.driver", undefined, true],
  ["#contracts/ports/notes.port", undefined, true],
  ["#modules/notes/drivers/local-notes.driver", undefined, true],
  ["#stackra/clients/billing", undefined, true],
  ["#node/drivers/postgres-notes.driver", undefined, false],
  ["#node/drivers/postgres-notes.driver", ["node", "worker"], true],
  ["#worker/drivers/kv-notes.driver", undefined, true],
];

describe(isWorkerLoadable, () => {
  it.each(TABLE)("%s with runtimes %j loads: %s", (from, runtimes, expected) => {
    expect(isWorkerLoadable(from, runtimes)).toBe(expected);
  });
});
