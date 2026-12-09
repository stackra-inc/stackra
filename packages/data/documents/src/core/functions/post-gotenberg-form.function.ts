/**
 * Stackra file contract:
 * Purpose: `postGotenbergForm`, one multipart call to a Gotenberg engine route, answering the PDF bytes.
 * Boundary: internal to this package (the `gotenberg` drivers); not exported from the entry. `outboundFetch`, no SDK,
 *           waiting `endpoint.timeoutMs` (the `documents.gotenbergTimeoutMs` setting, 30 s by default: rendering a
 *           document is slower than an ordinary 10 s call); a failure to connect, a timeout and an error status all
 *           become `PdfEngineFailedError`, keeping the transport's refusal (`request_timed_out`,
 *           `upstream_unreachable`, `upstream_failed` or `upstream_refused`) as its cause. A render is a `POST`
 *           without an `Idempotency-Key`, so it is sent once.
 * Runtime: isomorphic
 * Governing contract: ADR 0365 (decision 2); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { outboundFetch, requireOk } from "@stackra/transport";

import { PdfEngineFailedError } from "#core/errors/pdf-engine-failed.error";
import type { GotenbergEndpoint } from "#core/types/gotenberg-endpoint.type";

/**
 * The PDF the engine at `endpoint` answers for `form` on `route`.
 *
 * @throws PdfEngineFailedError when the engine cannot be reached, times out (the cause is `RequestTimedOutError`) or
 *         answers an error status.
 *
 * @example
 * const pdf = await postGotenbergForm(endpoint, "/forms/pdfengines/merge", form);
 */
export async function postGotenbergForm(
  endpoint: GotenbergEndpoint,
  route: string,
  form: FormData,
): Promise<Uint8Array> {
  let response: Response;
  try {
    response = await outboundFetch(`${endpoint.url.replace(/\/+$/u, "")}${route}`, {
      name: "documents.gotenberg",
      timeout: Duration.parse(`${endpoint.timeoutMs}ms`),
      method: "POST",
      body: form,
      headers: { ...endpoint.headers },
    });
  } catch (error) {
    throw PdfEngineFailedError.create({ route, status: null }, { cause: error });
  }
  await requireOk(response).catch((error: unknown) => {
    throw PdfEngineFailedError.create({ route, status: response.status }, { cause: error });
  });
  return new Uint8Array(await response.arrayBuffer());
}
