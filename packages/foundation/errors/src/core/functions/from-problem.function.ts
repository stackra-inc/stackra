/**
 * Stackra file contract:
 * Purpose: `fromProblem(body, options?)`, a refusal body read back as `ProblemDetails`, whichever form the producer
 *          sent: the RFC 9457 problem (this release), the plain ADR 0140 envelope (an older producer), or Encore's
 *          typed-endpoint error `{ code, message, details }` whose `details` hold either of those. Members the body
 *          left out are filled from the one error table (`ErrorKind` meta): the kind from the category, the status
 *          (else the answer's), the title and the docs `type`.
 * Boundary: pure. The body is untrusted data: only members of the documented types are read (a string `code`, a
 *           boolean `retryable`, objects for `details` and `fieldErrors`, strings for the rest), an unknown kind or
 *           category is `internal`, and anything else is dropped. A body that is not a refusal (no string `code`, no
 *           boolean `retryable`, no `category` or `kind`) is `undefined`, so the caller decides (a client raises its
 *           transport error, never a `SyntaxError`).
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: `fromProblem`); ADR 0140 (decisions 1 and 2); ADR 0237
 *                     (STA-2934 note: typed endpoints answer through Encore's `APIError`); RFC 9457.
 */
import { Enum } from "@stackra/contracts";

import { PROBLEM_DOCS } from "#core/constants/problem-docs.constant";
import { ErrorKind } from "#core/enums/error-kind.enum";
import type { FieldErrors } from "#core/types/field-errors.type";
import type { ProblemDetails } from "#core/types/problem-details.type";

/** A plain JSON object. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `value` when it is a string. */
function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** The kind a body names: its `kind` when it is one, else the kind whose category it names, else `internal`. */
function kindOf(body: Readonly<Record<string, unknown>>): ErrorKind {
  const kinds = Enum.values(ErrorKind);
  const named = kinds.find((kind) => kind === body["kind"]);
  if (named !== undefined) return named;
  return (
    kinds.find((kind) => Enum.meta(ErrorKind, kind).category === body["category"]) ??
    ErrorKind.Internal
  );
}

/** Whether `body` carries a refusal: a string code, a boolean retry flag, and a category or a kind. */
function isRefusalBody(body: unknown): body is Readonly<Record<string, unknown>> {
  return (
    isRecord(body) &&
    typeof body["code"] === "string" &&
    typeof body["retryable"] === "boolean" &&
    (typeof body["category"] === "string" || typeof body["kind"] === "string")
  );
}

/**
 * The problem details `body` carries, or `undefined` when it carries no refusal.
 *
 * @param options - `status`: the HTTP status the body came with, used when the body names none.
 * @example
 * fromProblem({ code: "order_locked", category: "conflict", retryable: false }, { status: 409 });
 * // { type: ".../customers/problems#order_locked", title: "Conflict", status: 409, code: "order_locked",
 * //   kind: "conflict", category: "conflict", retryable: false }
 * fromProblem({ code: "aborted", message: "order_locked", details: { code: "order_locked", ... } }); // the details
 * fromProblem("<html>502</html>"); // undefined
 */
export function fromProblem(
  body: unknown,
  options: { readonly status?: number } = {},
): ProblemDetails | undefined {
  // Encore's typed `APIError`: `{ code, message, details }`, the problem (or an older envelope) in `details`.
  const source =
    !isRefusalBody(body) && isRecord(body) && isRefusalBody(body["details"])
      ? body["details"]
      : body;
  if (!isRefusalBody(source)) return undefined;
  const kind = kindOf(source);
  const meta = Enum.meta(ErrorKind, kind);
  const code = source["code"] as string;
  const status =
    typeof source["status"] === "number" && Number.isInteger(source["status"])
      ? source["status"]
      : (options.status ?? meta.httpStatus);
  const optional = {
    detail: text(source["detail"]),
    instance: text(source["instance"]),
    correlationId: text(source["correlationId"]),
    action: text(source["action"]),
  };
  return {
    type: text(source["type"]) ?? `${PROBLEM_DOCS}#${code}`,
    title: text(source["title"]) ?? meta.title,
    status,
    ...(optional.detail === undefined ? {} : { detail: optional.detail }),
    ...(optional.instance === undefined ? {} : { instance: optional.instance }),
    code,
    kind,
    category: meta.category,
    retryable: source["retryable"] as boolean,
    ...(isRecord(source["details"]) ? { details: { ...source["details"] } } : {}),
    // Field errors map a path to a snake_case code: a member of another type is dropped.
    ...(isRecord(source["fieldErrors"])
      ? {
          fieldErrors: Object.fromEntries(
            Object.entries(source["fieldErrors"]).filter(([, why]) => typeof why === "string"),
          ) as FieldErrors,
        }
      : {}),
    ...(optional.correlationId === undefined ? {} : { correlationId: optional.correlationId }),
    ...(optional.action === undefined ? {} : { action: optional.action }),
  };
}
