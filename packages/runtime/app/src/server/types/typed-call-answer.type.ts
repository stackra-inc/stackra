/**
 * Stackra file contract:
 * Purpose: `TypedCallAnswer`, what `serveTypedCall` answers: the call's output as JSON data with its `Cache-Control`
 *          value, or a refusal as the Encore error code, the HTTP status a raw adapter would send and the refusal's
 *          RFC 9457 problem details (a superset of the ADR 0140 envelope), which the generated adapter throws as
 *          Encore's `APIError` (the problem as its details, which `fromProblem` lifts back out on the client).
 * Boundary: a type only; no Encore type, so the library never imports Encore.
 * Runtime: node
 * Governing contract: ADR 0237 (STA-2934 note); ADR 0140 (the error envelope); ADR 0232 (amendment of 2026-12-09:
 *                     problem details).
 */
import type { ProblemDetails } from "@stackra/errors";

/** One answer of a typed call. */
export type TypedCallAnswer =
  | {
      /** The call ran. */
      readonly ok: true;
      /** Its output as JSON data (what `Response.json` would send), or undefined for none. */
      readonly output: unknown;
      /**
       * The `Cache-Control` value the adapter sends as its `Header<"Cache-Control">` field: `private, no-store` for a
       * verified actor or a signed-in request (ADR 0325 rule 22), `no-store` otherwise.
       */
      readonly cacheControl: string;
    }
  | {
      /** The call was refused. */
      readonly ok: false;
      /** Encore's error code (`ErrCode` of `encore.dev/api`), from `ENCORE_ERROR_CODES`. */
      readonly code: string;
      /** The status a raw adapter answers for the same refusal. */
      readonly status: number;
      /**
       * The problem details (the envelope plus `type`, `title`, `status` and `kind`); for a guard or a missing actor
       * only `request_refused`, naming no check. The field keeps its `envelope` name, since the problem is a superset.
       */
      readonly envelope: ProblemDetails;
    };
