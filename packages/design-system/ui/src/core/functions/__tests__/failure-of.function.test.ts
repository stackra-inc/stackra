/**
 * Stackra file contract:
 * Purpose: proves `failureOf`, the classifier of the one error list: every kind is reached from the codes, categories
 *          and HTTP statuses that mean it and from a network failure of `fetch`; an unknown code, an unknown value and
 *          nothing at all are `server`; the app's own codes win over the table, the table over the category and the
 *          category over the status; each kind has its one next step; the reference and the field errors are read from
 *          the value or the envelope it carries; and a message never decides the kind.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0140 (error envelope); STA-3746 (one error list).
 */
import { FailureKind } from "#contracts/enums/failure-kind.enum";
import { failureOf } from "#core/functions/failure-of.function";

/** The next step of the failure of `error`. */
const step = (error: unknown) => failureOf(error).step;

describe("failureOf", () => {
  it.each([
    ["validation", { code: "validation", category: "validation", retryable: false }],
    ["permission", { code: "forbidden", category: "forbidden", retryable: false }],
    ["entitlement", { code: "entitlement_required", category: "entitlement_required" }],
    ["expired", { code: "unauthenticated", category: "unauthenticated" }],
    ["not-found", { code: "not_found", category: "not_found" }],
    ["conflict", { code: "order_not_payable", category: "conflict" }],
    ["rate-limited", { code: "rate_limited", category: "rate_limited", retryable: true }],
    ["network", new TypeError("Failed to fetch")],
    ["unavailable", { code: "unavailable", category: "unavailable", retryable: true }],
    ["integration", { code: "integration_failed" }],
    ["server", { code: "internal", category: "internal" }],
  ] as const)("sorts a %s failure", (kind, error) => {
    expect(failureOf(error).kind).toBe(kind);
  });

  it("reaches every kind in the list", () => {
    const reached = new Set(
      [
        { code: "invalid_argument" },
        { status: 403 },
        { status: 402 },
        { status: 401 },
        { status: 404 },
        { status: 409 },
        { status: 429 },
        { name: "TimeoutError" },
        { status: 503 },
        { status: 424 },
        { status: 500 },
      ].map((error) => failureOf(error).kind),
    );
    expect([...reached].toSorted()).toEqual([...FailureKind].toSorted());
  });

  it("gives each kind its one next step", () => {
    expect(step({ code: "validation" })).toBe("none");
    expect(step({ code: "forbidden" })).toBe("none");
    expect(step({ code: "entitlement_required" })).toBe("settings");
    expect(step({ code: "unauthenticated" })).toBe("sign-in");
    expect(step({ code: "not_found" })).toBe("none");
    expect(step({ code: "conflict" })).toBe("reload");
    expect(step({ code: "rate_limited" })).toBe("retry");
    expect(step(new TypeError("Network request failed"))).toBe("retry");
    expect(step({ code: "unavailable" })).toBe("retry");
    expect(step({ code: "integration_failed" })).toBe("settings");
    expect(step({ code: "internal" })).toBe("retry");
  });

  it("sorts an unknown code, an unknown value and nothing as server", () => {
    expect(failureOf({ code: "something_new_and_strange" })).toEqual({
      kind: "server",
      step: "retry",
      code: "something_new_and_strange",
    });
    expect(failureOf(new Error("boom"))).toEqual({ kind: "server", step: "retry" });
    expect(failureOf("boom")).toEqual({ kind: "server", step: "retry" });
    expect(failureOf(undefined)).toEqual({ kind: "server", step: "retry" });
    expect(failureOf(null)).toEqual({ kind: "server", step: "retry" });
  });

  it("lets the app's own codes win over the table, and the table over the category and the status", () => {
    expect(
      failureOf({ code: "order_not_payable" }, { codes: { order_not_payable: "conflict" } }).kind,
    ).toBe("conflict");
    expect(failureOf({ code: "not_found" }, { codes: { not_found: "permission" } }).kind).toBe(
      "permission",
    );
    expect(failureOf({ code: "unauthenticated", category: "forbidden", status: 404 }).kind).toBe(
      "expired",
    );
    expect(failureOf({ code: "order_late", category: "conflict", status: 500 }).kind).toBe(
      "conflict",
    );
  });

  it("reads HTTP statuses, any other 5xx as server, and a 4xx it does not know as server", () => {
    expect(failureOf({ status: 400 }).kind).toBe("validation");
    expect(failureOf({ statusCode: 422 }).kind).toBe("validation");
    expect(failureOf({ status: 410 }).kind).toBe("not-found");
    expect(failureOf({ status: 412 }).kind).toBe("validation");
    expect(failureOf({ status: 502 }).kind).toBe("unavailable");
    expect(failureOf({ status: 504 }).kind).toBe("unavailable");
    expect(failureOf({ status: 507 }).kind).toBe("server");
    expect(failureOf({ status: 418 }).kind).toBe("server");
  });

  it("treats a transport that got no answer as the network, and one that got a bad answer by its kind", () => {
    expect(failureOf({ code: "transport", category: "unavailable", reason: "network" }).kind).toBe(
      "network",
    );
    expect(failureOf({ code: "transport", category: "unavailable", reason: "timeout" }).kind).toBe(
      "network",
    );
    expect(
      failureOf({ code: "transport", category: "unavailable", reason: "response", status: 502 })
        .kind,
    ).toBe("unavailable");
  });

  it("knows the network failures of fetch by their name, never by any message", () => {
    expect(failureOf(new TypeError("NetworkError when attempting to fetch resource.")).kind).toBe(
      "network",
    );
    expect(failureOf(new TypeError("Load failed")).kind).toBe("network");
    expect(failureOf({ name: "NetworkError" }).kind).toBe("network");
    expect(failureOf(new TypeError("Cannot read properties of undefined")).kind).toBe("server");
    expect(failureOf(new Error("Failed to fetch")).kind).toBe("server");
  });

  it("reads the code, the reference and the field errors, from the value or its envelope", () => {
    expect(
      failureOf({
        code: "validation",
        category: "validation",
        correlationId: "req_8Fq2",
        fieldErrors: { "lines.0.quantity": "too_large", ignored: 3 },
      }),
    ).toEqual({
      kind: "validation",
      step: "none",
      code: "validation",
      reference: "req_8Fq2",
      fieldErrors: { "lines.0.quantity": "too_large" },
    });
    expect(
      failureOf({
        status: 409,
        envelope: { code: "conflict", category: "conflict", correlationId: "c1" },
      }),
    ).toEqual({ kind: "conflict", step: "reload", code: "conflict", reference: "c1" });
    expect(failureOf({ body: { code: "not_found" }, requestId: "r-9" }).reference).toBe("r-9");
    expect(failureOf({ error: { code: "forbidden", traceId: "t-1" } })).toEqual({
      kind: "permission",
      step: "none",
      code: "forbidden",
      reference: "t-1",
    });
  });

  it("ignores empty and wrongly typed fields", () => {
    expect(failureOf({ code: "", category: 7, status: "404", correlationId: "" })).toEqual({
      kind: "server",
      step: "retry",
    });
    expect(failureOf({ code: "validation", fieldErrors: { a: 1 } }).fieldErrors).toBeUndefined();
  });
});
