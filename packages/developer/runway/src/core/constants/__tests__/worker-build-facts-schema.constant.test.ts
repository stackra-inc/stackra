/**
 * Stackra file contract:
 * Purpose: unit tests of `WORKER_BUILD_FACTS_SCHEMA`: the shared facts fixture (the shape gen's `emitWorkerFacts` writes
 *          for the template's example service with Workers selected) parses, and the schema stays strict and versioned
 *          (an unknown key, another version, a lower-case binding or a queue name Cloudflare refuses is refused), so gen
 *          and Runway never drift silently.
 * Boundary: test only; reads the JSON fixture beside it. gen's own test holds its emitter's output equal to the same
 *           fixture (ADR 0542 Enforcement).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2, Enforcement).
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";

/** The shared facts fixture. */
const FIXTURE = JSON.parse(
  readFileSync(new URL("./fixtures/worker-build-facts.fixture.json", import.meta.url), "utf8"),
) as Record<string, unknown>;

describe("WORKER_BUILD_FACTS_SCHEMA", () => {
  it("parses the shared facts fixture unchanged", () => {
    expect(WORKER_BUILD_FACTS_SCHEMA.parse(FIXTURE)).toEqual(FIXTURE);
  });

  it("refuses an unknown key and another version", () => {
    expect(WORKER_BUILD_FACTS_SCHEMA.safeParse({ ...FIXTURE, extra: true }).success).toBe(false);
    expect(WORKER_BUILD_FACTS_SCHEMA.safeParse({ ...FIXTURE, version: 2 }).success).toBe(false);
  });

  it("refuses a binding that is not SCREAMING_SNAKE and a queue name Cloudflare refuses", () => {
    expect(
      WORKER_BUILD_FACTS_SCHEMA.safeParse({ ...FIXTURE, kv: [{ binding: "cache" }] }).success,
    ).toBe(false);
    expect(
      WORKER_BUILD_FACTS_SCHEMA.safeParse({
        ...FIXTURE,
        queues: [{ name: "Bad_Name", binding: "QUEUE_BAD", consume: true, carries: "jobs" }],
      }).success,
    ).toBe(false);
  });
});
