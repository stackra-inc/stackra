/**
 * Stackra file contract:
 * Purpose: `sendUploadRequest`, the `outboundFetch` every client uploader sends with: a request that gets no response
 *          (a network failure, a refused connection, a bad URL, no answer within the timeout) becomes an
 *          `UploadFailedError` of status 0.
 * Boundary: internal to this package (the `http` and `tus` uploader drivers and `askForUpload` use it). It answers any
 *           response as it came, a failed status included: the caller decides what a status means. The URL and the
 *           body are never put in the error; the failure is kept as its `cause` (`request_timed_out` for a timeout,
 *           `upstream_unreachable` for a network failure). The caller passes the timeout from `MediaConfig`
 *           (`requestTimeout` for a call without file bytes, `uploadTimeout` for one with), and a request is sent once
 *           (`attempts: 1`): the uploaders own their retry policy (the tus driver resumes from the server's offset, and
 *           the creation `POST` is never repeated).
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2); ADR 0142 (drivers behind a port); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { outboundFetch } from "@stackra/transport";

import { UploadFailedError } from "#core/errors/upload-failed.error";
import type { UploadRequestOptions } from "#core/types/upload-request-options.type";

/**
 * `fetch(url, init)` bounded by `options.timeout`, with a failure turned into an `UploadFailedError` of status 0.
 *
 * @throws UploadFailedError (status 0, the failure as its cause) when no response arrives.
 * @example
 * const put = await sendUploadRequest(
 *   signed.url,
 *   { method: "PUT", headers: signed.headers, body: file },
 *   { name: "media.upload_put", timeout: config.uploadTimeout },
 * );
 */
export async function sendUploadRequest(
  url: string,
  init: RequestInit,
  options: UploadRequestOptions,
): Promise<Response> {
  try {
    return await outboundFetch(url, {
      ...init,
      name: options.name,
      timeout: options.timeout,
      attempts: 1,
    });
  } catch (error) {
    throw UploadFailedError.create({ status: 0, serviceCode: null }, { cause: error });
  }
}
