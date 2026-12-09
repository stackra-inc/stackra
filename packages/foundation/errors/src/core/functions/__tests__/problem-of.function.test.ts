/**
 * Stackra file contract:
 * Purpose: the guard of the one error table (STA-3952): for every `ErrorKind`, `problemOf` gives the kind's status and
 *          an RFC 9457 body with `type` (the docs link of the code), `title`, `status`, `code`, `kind`, `category` and
 *          `retryable`; a refusal keeps its envelope (details, field errors) and the sender's correlation id and
 *          action; every `TransportCode` keeps its kind's category and retry flag with its own status; `instance`
 *          drops a query string; and `problemTable` is `problemOf` of every row.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0232 (amendment of
 *                     2026-12-09); ADR 0140 (decisions 1 to 3); RFC 9457.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { Refusal } from "#core/bases/refusal.base";
import { PROBLEM_DOCS } from "#core/constants/problem-docs.constant";
import { ErrorKind } from "#core/enums/error-kind.enum";
import { TransportCode } from "#core/enums/transport-code.enum";
import { problemOf } from "#core/functions/problem-of.function";
import { problemTable } from "#core/functions/problem-table.function";

/** A refusal with a detail, as an app declares one. */
class OrderLockedError extends Refusal({ kind: ErrorKind.Conflict }) {
  orderId!: string;
}

describe("problemOf", () => {
  it.each(Enum.values(ErrorKind))("maps the kind %s to its status and problem body", (kind) => {
    const meta = Enum.meta(ErrorKind, kind);
    expect(problemOf({ kind }, { correlationId: "req_1" })).toEqual({
      type: `${PROBLEM_DOCS}#${kind}`,
      title: meta.title,
      status: meta.httpStatus,
      code: kind,
      kind,
      category: meta.category,
      retryable: meta.retryable,
      correlationId: "req_1",
    });
  });

  it("gives every kind a distinct status and title", () => {
    const kinds = Enum.values(ErrorKind);
    expect(new Set(kinds.map((kind) => Enum.meta(ErrorKind, kind).httpStatus)).size).toBe(
      kinds.length,
    );
    expect(new Set(kinds.map((kind) => Enum.meta(ErrorKind, kind).title)).size).toBe(kinds.length);
  });

  it("keeps a refusal's envelope and adds the sender's context", () => {
    const refusal = OrderLockedError.create(
      { orderId: "ord_1" },
      { fieldErrors: { id: "locked" } },
    );
    expect(
      problemOf(refusal, {
        correlationId: "req_7",
        action: "orders.order.cancel@1",
        instance: "/orders/ord_1/cancel?email=a@b.c",
        detail: "The order is locked.",
      }),
    ).toEqual({
      type: `${PROBLEM_DOCS}#order_locked`,
      title: "Conflict",
      status: 409,
      detail: "The order is locked.",
      instance: "/orders/ord_1/cancel",
      code: "order_locked",
      kind: "conflict",
      category: "conflict",
      retryable: false,
      details: { orderId: "ord_1" },
      fieldErrors: { id: "locked" },
      correlationId: "req_7",
      action: "orders.order.cancel@1",
    });
  });

  it("reports failed_precondition under the precondition_failed category", () => {
    const problem = problemOf({ kind: ErrorKind.FailedPrecondition, code: "scope_unresolved" });
    expect([problem.kind, problem.category, problem.status]).toEqual([
      "failed_precondition",
      "precondition_failed",
      412,
    ]);
  });

  it("lets a source override the code and the retry flag, never the status", () => {
    const problem = problemOf({ kind: ErrorKind.Internal, code: "cron_failed", retryable: true });
    expect([problem.code, problem.retryable, problem.status]).toEqual(["cron_failed", true, 500]);
  });

  it.each(Enum.values(TransportCode))(
    "maps the transport code %s to its kind and status",
    (code) => {
      const row = Enum.meta(TransportCode, code);
      const problem = problemOf(code);
      expect(problem).toEqual({
        type: `${PROBLEM_DOCS}#${code}`,
        title: row.title,
        status: row.httpStatus,
        code,
        kind: row.kind,
        category: Enum.meta(ErrorKind, row.kind).category,
        retryable: Enum.meta(ErrorKind, row.kind).retryable,
      });
    },
  );
});

describe("problemTable", () => {
  it("is problemOf of every kind, then of every transport code", () => {
    expect(problemTable()).toEqual([
      ...Enum.values(ErrorKind).map((kind) => problemOf({ kind })),
      ...Enum.values(TransportCode).map((code) => problemOf(code)),
    ]);
    expect(Object.isFrozen(problemTable()[0])).toBe(true);
  });
});
