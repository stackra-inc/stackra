/**
 * Stackra file contract:
 * Purpose: `sendToAuthority`, the one way a driver sends a request through `FiscalTransport`: a transport that throws
 *          because nothing came back (a network error, a timeout, a refused connection) becomes the retryable
 *          `FiscalAuthorityUnavailableError` with the original error as its `cause`, so `FiscalService.submitPending`
 *          and `pollSubmitted` stop cleanly and keep the record sealed instead of failing the whole run.
 * Boundary: a function over the transport port; it reads no status (that is `assertAnswered`'s job) and never puts the
 *           request or its body in the error's details, only the driver key and status 0.
 * Runtime: isomorphic
 * Governing contract: ADR 0364 (decisions 3 and 4); ADR 0140 (refusal envelope and `cause`).
 */
import { isRefusal } from "@stackra/errors";

import type { FiscalTransport } from "#contracts/ports/fiscal-transport.port";
import type { TransportRequest } from "#contracts/types/transport-request.type";
import type { TransportResponse } from "#contracts/types/transport-response.type";
import { FiscalAuthorityUnavailableError } from "#core/errors/fiscal-authority-unavailable.error";

/**
 * Sends `request` and returns the response of any status.
 *
 * @example
 * const response = assertAnswered(await sendToAuthority(this.transport, request, this.key), this.key);
 * @param transport - the host's transport.
 * @param request - the request to send.
 * @param driver - the key of the driver sending it, for the error's details.
 * @throws FiscalAuthorityUnavailableError (status 0, the transport's error as `cause`) when nothing came back; a
 *         `FiscalAuthorityUnavailableError` the transport threw itself passes through unchanged.
 */
export async function sendToAuthority(
  transport: FiscalTransport,
  request: TransportRequest,
  driver: string,
): Promise<TransportResponse> {
  try {
    return await transport.send(request);
  } catch (error) {
    if (isRefusal(error, FiscalAuthorityUnavailableError)) throw error;
    throw FiscalAuthorityUnavailableError.create({ driver, status: 0 }, { cause: error });
  }
}
