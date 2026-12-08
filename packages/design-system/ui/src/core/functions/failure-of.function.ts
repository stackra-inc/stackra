/**
 * Stackra file contract:
 * Purpose: `failureOf`, the one classifier of the error list: it sorts any caught value into a `FailureKind` with its
 *          one next step, and reads the code, the reference and the field errors it carried. It reads a refusal or an
 *          ADR 0140 envelope (its `code` and `category`), an HTTP error (`status`), a transport failure, a network
 *          error of `fetch`, and anything else as `server`. The app's own codes (`options.codes`) win over the built-in
 *          table of codes, which wins over the category, which wins over the HTTP status.
 * Boundary: pure and duck-typed, so this package does not depend on `@stackra/errors` or a client: it reads the value
 *           itself and an `envelope`, `body` or `error` object on it. It never reads a message to decide, since words
 *           change with the language (ADR 0140: clients branch on the category, never on text). Toasts, inline
 *           errors and ErrorState all read it, so a failure says the same thing wherever it shows.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same rule on web and native); ADR 0140 (error envelope, categories and
 *          codes); STA-3746 (one error list, owner approval 2026-12-08).
 */
import type { FailureKind } from "#contracts/enums/failure-kind.enum";
import type { Failure } from "#contracts/types/failure.type";
import type { FailureOptions } from "#contracts/types/failure-options.type";
import { FAILURE_STEP } from "#core/constants/failure-step.constant";

/** The kind of each well-known code: the envelope's kind codes, the core refusals and the common RPC codes. */
const BY_CODE: Readonly<Record<string, FailureKind>> = Object.freeze({
  validation: "validation",
  invalid_argument: "validation",
  invalid_input: "validation",
  failed_precondition: "validation",
  precondition_failed: "validation",
  unauthenticated: "expired",
  session_expired: "expired",
  token_expired: "expired",
  forbidden: "permission",
  permission_denied: "permission",
  bridge_rejected: "permission",
  entitlement_required: "entitlement",
  not_found: "not-found",
  conflict: "conflict",
  aborted: "conflict",
  already_exists: "conflict",
  idempotency_key_in_progress: "conflict",
  idempotency_key_reused: "conflict",
  rate_limited: "rate-limited",
  resource_exhausted: "rate-limited",
  too_many_requests: "rate-limited",
  unavailable: "unavailable",
  service_unavailable: "unavailable",
  deadline_exceeded: "unavailable",
  workflow_timed_out: "unavailable",
  integration_failed: "integration",
  internal: "server",
  unknown: "server",
});

/** The kind of each envelope category (ADR 0140). */
const BY_CATEGORY: Readonly<Record<string, FailureKind>> = Object.freeze({
  validation: "validation",
  unauthenticated: "expired",
  entitlement_required: "entitlement",
  forbidden: "permission",
  not_found: "not-found",
  conflict: "conflict",
  precondition_failed: "validation",
  rate_limited: "rate-limited",
  unavailable: "unavailable",
  internal: "server",
});

/** The kind of each HTTP status an answer without an envelope can carry; any other 5xx is `server`. */
const BY_STATUS: Readonly<Record<number, FailureKind>> = Object.freeze({
  400: "validation",
  401: "expired",
  402: "entitlement",
  403: "permission",
  404: "not-found",
  408: "unavailable",
  409: "conflict",
  410: "not-found",
  412: "validation",
  422: "validation",
  424: "integration",
  429: "rate-limited",
  502: "unavailable",
  503: "unavailable",
  504: "unavailable",
});

/** The words a browser or React Native puts on the `TypeError` of a `fetch` that got no answer. */
const FETCH_FAILED = /fetch|network|load failed/i;

/** A non-empty string, else nothing. */
const textOf = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/** A whole number, else nothing. */
const numberOf = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isInteger(value) ? value : undefined;

/** An object to read fields from, else nothing. */
const objectOf = (value: unknown): Readonly<Record<string, unknown>> | undefined =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;

/** The field errors of a refusal: each path to a string. */
const fieldErrorsOf = (value: unknown): Readonly<Record<string, string>> | undefined => {
  const fields = objectOf(value);
  if (fields === undefined) return undefined;
  const entries = Object.entries(fields).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  );
  return entries.length === 0 ? undefined : Object.freeze(Object.fromEntries(entries));
};

/** Whether the value is what `fetch` throws when it gets no answer, or a timeout. */
const isNetworkError = (layer: Readonly<Record<string, unknown>>): boolean => {
  const name = textOf(layer["name"]);
  if (name === "NetworkError" || name === "TimeoutError") return true;
  return name === "TypeError" && FETCH_FAILED.test(textOf(layer["message"]) ?? "");
};

/**
 * Sorts a caught value into a failure.
 *
 * @param error - whatever was caught: a refusal, an envelope, an HTTP or transport error, a `fetch` failure, anything
 * @param options - the app's own codes and their kinds, read first
 * @returns the kind, its next step, and the code, reference and field errors the value carried
 * @example
 * failureOf({ code: "not_found", category: "not_found", retryable: false }); // { kind: "not-found", step: "none", code: "not_found" }
 * failureOf(new TypeError("Failed to fetch")); // { kind: "network", step: "retry" }
 * failureOf({ code: "order_not_payable" }, { codes: { order_not_payable: "conflict" } }); // { kind: "conflict", … }
 */
export function failureOf(error: unknown, options: FailureOptions = {}): Failure {
  const top = objectOf(error);
  // The value itself first, then an envelope it carries.
  const layers = [
    top,
    objectOf(top?.["envelope"]),
    objectOf(top?.["body"]),
    objectOf(top?.["error"]),
  ].filter((layer): layer is Readonly<Record<string, unknown>> => layer !== undefined);
  const read = <T>(
    pick: (layer: Readonly<Record<string, unknown>>) => T | undefined,
  ): T | undefined => {
    for (const layer of layers) {
      const value = pick(layer);
      if (value !== undefined) return value;
    }
    return undefined;
  };

  const code = read((layer) => textOf(layer["code"]));
  const category = read((layer) => textOf(layer["category"]));
  const status = read((layer) => numberOf(layer["status"]) ?? numberOf(layer["statusCode"]));
  const reason = read((layer) => textOf(layer["reason"]));
  const statusKind =
    status === undefined
      ? undefined
      : (BY_STATUS[status] ?? (status >= 500 ? "server" : undefined));

  const kind: FailureKind =
    (code === undefined ? undefined : (options.codes?.[code] ?? BY_CODE[code])) ??
    // A transport that got no answer at all is the network, whatever kind it was raised as.
    (reason === "network" || reason === "timeout" ? "network" : undefined) ??
    (category === undefined ? undefined : BY_CATEGORY[category]) ??
    statusKind ??
    (layers.some(isNetworkError) ? "network" : "server");

  const reference = read(
    (layer) =>
      textOf(layer["correlationId"]) ??
      textOf(layer["reference"]) ??
      textOf(layer["requestId"]) ??
      textOf(layer["traceId"]),
  );
  const fieldErrors = read((layer) => fieldErrorsOf(layer["fieldErrors"]));
  return Object.freeze({
    kind,
    step: FAILURE_STEP[kind],
    ...(code === undefined ? {} : { code }),
    ...(reference === undefined ? {} : { reference }),
    ...(fieldErrors === undefined ? {} : { fieldErrors }),
  });
}
