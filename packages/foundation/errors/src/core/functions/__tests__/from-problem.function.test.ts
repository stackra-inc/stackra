/**
 * Stackra file contract:
 * Purpose: unit tests of `fromProblem`: a problem round-trips for every kind; an ADR 0140 envelope and Encore's typed
 *          `{ code, message, details }` are read as problems with the table's members filled in; untrusted members of
 *          the wrong type are dropped; and a body that is not a refusal (HTML, text, an empty object) is `undefined`.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0232 (amendment of
 *                     2026-12-09); ADR 0140.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { PROBLEM_DOCS } from "#core/constants/problem-docs.constant";
import { ErrorKind } from "#core/enums/error-kind.enum";
import { fromProblem } from "#core/functions/from-problem.function";
import { problemOf } from "#core/functions/problem-of.function";

describe("fromProblem", () => {
  it.each(Enum.values(ErrorKind))("reads back the problem of %s unchanged", (kind) => {
    const problem = problemOf(
      { kind, code: `${kind}_x` },
      { correlationId: "req_1", instance: "/a" },
    );
    expect(fromProblem(structuredClone(problem))).toEqual(problem);
  });

  it("reads an older producer's envelope, filling the members from the table", () => {
    expect(
      fromProblem(
        {
          code: "scope_unresolved",
          category: "precondition_failed",
          retryable: false,
          correlationId: "req_2",
        },
        { status: 412 },
      ),
    ).toEqual({
      type: `${PROBLEM_DOCS}#scope_unresolved`,
      title: "Precondition failed",
      status: 412,
      code: "scope_unresolved",
      kind: "failed_precondition",
      category: "precondition_failed",
      retryable: false,
      correlationId: "req_2",
    });
  });

  it("lifts the problem out of Encore's typed APIError body", () => {
    const problem = problemOf(
      { kind: ErrorKind.Conflict, code: "order_locked" },
      { correlationId: "req_3" },
    );
    expect(fromProblem({ code: "aborted", message: "order_locked", details: problem })).toEqual(
      problem,
    );
  });

  it("drops members of the wrong type and maps an unknown category to internal", () => {
    expect(
      fromProblem({
        code: "x",
        category: "nonsense",
        retryable: true,
        details: "not an object",
        fieldErrors: { a: "bad", b: 3 },
        correlationId: 7,
      }),
    ).toEqual({
      type: `${PROBLEM_DOCS}#x`,
      title: "Internal error",
      status: 500,
      code: "x",
      kind: "internal",
      category: "internal",
      retryable: true,
      fieldErrors: { a: "bad" },
    });
  });

  it.each([["<html>502 Bad Gateway</html>"], [undefined], [{}], [{ code: "x" }], [[1, 2]]])(
    "is undefined for a body that carries no refusal (%j)",
    (body) => {
      expect(fromProblem(body, { status: 502 })).toBeUndefined();
    },
  );
});
