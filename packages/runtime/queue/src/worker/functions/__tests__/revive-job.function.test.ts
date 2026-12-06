/**
 * Stackra file contract:
 * Purpose: unit tests of `reviveJob`: a job message's body becomes the `QueuedJob` it was, its `runAt` a `Date` again
 *          and its other fields (scope, chain, a field it does not check) kept; a body that is not a job throws.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { reviveJob } from "#worker/functions/revive-job.function";

/** A job as it crosses the wire: JSON, so `runAt` is a string. */
const WIRE = {
  id: "job_1",
  body: {
    id: "job_1",
    queue: "notes",
    key: "notes.note.index@1",
    input: { noteId: "not_1" },
    scope: { id: "scp_acme", path: "platform.app.scp_acme" },
    status: "waiting",
    attempts: 2,
    runAt: "2026-12-06T12:00:00.000Z",
    lease: "PT6M",
    chain: [{ key: "notes.note.notify@1", input: {} }],
    later: "kept",
  },
};

describe(reviveJob, () => {
  it("revives the job with its runAt as a Date and its other fields kept", () => {
    const job = reviveJob(WIRE);
    expect(job.runAt).toEqual(new Date("2026-12-06T12:00:00.000Z"));
    expect(job).toMatchObject({
      id: "job_1",
      attempts: 2,
      scope: WIRE.body.scope,
      chain: WIRE.body.chain,
      later: "kept",
    });
    expect(Object.isFrozen(job)).toBe(true);
  });

  it("throws on a body that is not a job", () => {
    expect(() => reviveJob({ id: "m", body: { id: "evt_1" } })).toThrow();
    expect(() => reviveJob({ id: "m", body: { ...WIRE.body, runAt: "noon" } })).toThrow();
    expect(() => reviveJob("text")).toThrow();
  });
});
