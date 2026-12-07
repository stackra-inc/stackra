/**
 * Stackra file contract:
 * Purpose: `sendUploadRequest`, the `fetch` every client uploader sends with: a request that gets no response (a
 *          network failure, a refused connection, a bad URL) becomes an `UploadFailedError` of status 0.
 * Boundary: internal to this package (the `http` and `tus` uploader drivers and `askForUpload` use it). It answers any
 *           response as it came, a failed status included: the caller decides what a status means. The URL and the
 *           body are never put in the error; the network failure is kept as its `cause`.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2); ADR 0142 (drivers behind a port).
 */
import { UploadFailedError } from "#core/errors/upload-failed.error";

/**
 * `fetch(url, init)`, with a network failure turned into an `UploadFailedError` of status 0.
 *
 * @throws UploadFailedError (status 0, the failure as its cause) when no response arrives.
 * @example
 * const put = await sendUploadRequest(signed.url, { method: "PUT", headers: signed.headers, body: file });
 */
export async function sendUploadRequest(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    throw UploadFailedError.create({ status: 0, serviceCode: null }, { cause: error });
  }
}
