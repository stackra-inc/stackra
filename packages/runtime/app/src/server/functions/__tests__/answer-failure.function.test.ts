/**
 * Stackra file contract:
 * Purpose: unit tests of `answerFailure`: a refusal answers its kind's status and envelope and is never reported; any
 *          other thrown value is reported once with the correlation id and answered 500 with the `internal` problem,
 *          which says nothing of the error; a refusal whose envelope cannot be written is reported and answered 500; a
 *          throwing reporter still gets the client its answer; an error answered twice is reported once, and a bigint
 *          detail is answered as its string (STA-3953).
 * Boundary: test only; the memory `ErrorReporter` of @stackra/errors.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0140 (decisions 1 to 3); ADR 0232 (decision 8; amendment of
 *                     2026-12-09).
 */
import { ErrorKind, MemoryErrorReporterDriver, problemOf, Refusal } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import { describe, expect, it } from "@stackra/testing";

import { AppDrainingError } from "#server/errors/app-draining.error";
import { answerFailure } from "#server/functions/answer-failure.function";

class OrderLockedError extends Refusal({ kind: ErrorKind.Conflict }) {}

class LedgerRefusedError extends Refusal({ kind: ErrorKind.Conflict }) {
  total!: bigint;
}

/** A refusal whose class name breaks the code rule, so no envelope can be written for it. */
class LedgerRefusal extends Refusal({ kind: ErrorKind.Conflict }) {}

/** The `internal` problem of the one error table (ADR 0232 amendment of 2026-12-09), with the call's id. */
const INTERNAL = problemOf({ kind: ErrorKind.Internal }, { correlationId: "req-1" });

describe(answerFailure, () => {
  it("answers a refusal with its kind's status and envelope, unreported", async () => {
    const reporter = new MemoryErrorReporterDriver();
    const locked = answerFailure(OrderLockedError.create(), { correlationId: "req-1", reporter });
    expect(locked.status).toBe(409);
    expect(locked.headers.get("content-type")).toBe("application/problem+json");
    expect(await locked.json()).toEqual(
      problemOf(OrderLockedError.create(), { correlationId: "req-1" }),
    );
    const draining = answerFailure(AppDrainingError.create(), { correlationId: "req-1", reporter });
    expect(draining.status).toBe(503);
    expect(await draining.json()).toMatchObject({ code: "app_draining", retryable: true });
    expect(reporter.errors).toEqual([]);
  });

  it("reports anything else once with the correlation id and answers the internal envelope", async () => {
    const reporter = new MemoryErrorReporterDriver();
    const crash = new Error("AccessControl is not bound: password=hunter2");
    const response = answerFailure(crash, { correlationId: "req-1", reporter });
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual(INTERNAL);
    expect(body).not.toContain("AccessControl");
    expect(reporter.errors).toEqual([crash]);
    expect(reporter.contexts).toEqual([{ correlationId: "req-1" }]);
    expect(answerFailure("thrown string", { correlationId: "req-1", reporter }).status).toBe(500);
    expect(reporter.errors).toHaveLength(2);
  });

  it("reports and answers 500 for a refusal whose envelope cannot be written", async () => {
    const reporter = new MemoryErrorReporterDriver();
    const refusal = LedgerRefusal.create();
    const response = answerFailure(refusal, { correlationId: "req-1", reporter });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(INTERNAL);
    expect(reporter.errors).toEqual([refusal]);
  });

  it("answers a bigint detail as its decimal string, unreported (STA-3953)", async () => {
    const reporter = new MemoryErrorReporterDriver();
    const response = answerFailure(LedgerRefusedError.create({ total: 1n }), {
      correlationId: "req-1",
      reporter,
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: "ledger_refused",
      details: { total: "1" },
    });
    expect(reporter.errors).toEqual([]);
  });

  it("reports an error once however many boundaries answer it (STA-3953)", () => {
    const reporter = new MemoryErrorReporterDriver();
    const crash = new Error("pool exhausted");
    answerFailure(crash, { correlationId: "req-1", reporter });
    answerFailure(crash, { correlationId: "req-1", reporter });
    expect(reporter.errors).toEqual([crash]);
  });

  it("answers even when the reporter throws", async () => {
    class BrokenReporter extends ErrorReporter {
      report(): void {
        throw new Error("reporter down");
      }
    }
    const response = answerFailure(new Error("boom"), {
      correlationId: "req-1",
      reporter: new BrokenReporter(),
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(INTERNAL);
  });
});
