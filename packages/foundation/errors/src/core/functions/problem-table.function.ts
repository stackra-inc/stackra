/**
 * Stackra file contract:
 * Purpose: `problemTable()`, the one error table as data: one problem-details template per `ErrorKind` (its code is
 *          the kind) and per `TransportCode`, in enum order, each with its `type`, `title`, `status`, `kind`,
 *          `category` and `retryable` and no per-call member. Gen serialises it into what it writes where
 *          `@stackra/errors` cannot be imported: the gateway Worker, the OpenAPI responses and the SDKs' fallbacks.
 * Boundary: pure and deterministic: every row is `problemOf` of its kind or code, so the table and the live answers
 *           can never disagree. Rows are frozen.
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09: one generated table drives every transport); ADR 0140
 *                     (decision 3: transport mappings are generated, never hand-written).
 */
import { Enum } from "@stackra/contracts";

import { ErrorKind } from "#core/enums/error-kind.enum";
import { TransportCode } from "#core/enums/transport-code.enum";
import { problemOf } from "#core/functions/problem-of.function";
import type { ProblemDetails } from "#core/types/problem-details.type";

/**
 * The table: the ten kinds, then the transport codes.
 *
 * @example
 * problemTable().find((row) => row.code === "not_found")?.status; // 404
 */
export function problemTable(): readonly ProblemDetails[] {
  return Object.freeze([
    ...Enum.values(ErrorKind).map((kind) => Object.freeze(problemOf({ kind }))),
    ...Enum.values(TransportCode).map((code) => Object.freeze(problemOf(code))),
  ]);
}
