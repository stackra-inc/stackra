/**
 * Stackra file contract:
 * Purpose: the HTTP `Uploader` (`uploader: "http"`): asks the media module's `upload.create` endpoint
 *          (`media.uploadEndpoint`) for a signed URL, puts the file's bytes straight to the store with the signed
 *          headers, and returns the token.
 * Boundary: the bytes never pass through a service (ADR 0222 decision 2). The endpoint call carries the session cookie
 *           (`credentials: "include"`); the store call carries nothing but the signed headers. The service's answer is
 *           parsed, so a malformed one is a refusal, never a token built from it. Every failure is an
 *           `UploadFailedError`; neither the file nor the signed URL is ever logged or put in an error. The endpoint
 *           call and the network failures are the shared `askForUpload` and `sendUploadRequest`. The endpoint call waits
 *           `media.requestTimeout` (10 s by default); the signed `PUT`, which answers only after the whole file has been
 *           sent, waits `media.uploadTimeout` (5 min by default).
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2); ADR 0142 (drivers behind a port); ADR 0294 (decision 16); ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { Driver } from "@stackra/container";
import type { Duration } from "@stackra/contracts";

import type { MediaConfig } from "#config/media.config";
import { UploadFailedError } from "#core/errors/upload-failed.error";
import { askForUpload } from "#core/functions/ask-for-upload.function";
import { sendUploadRequest } from "#core/functions/send-upload-request.function";
import { Uploader } from "#core/ports/uploader.port";
import type { Upload } from "#core/values/upload.value";

/**
 * Uploads through a signed URL.
 *
 * @example
 * // runway.yaml (web app): config.media: { uploader: http }
 * const upload = await container.get(Uploader).upload(file, null);
 */
export class HttpUploaderDriver extends Driver(Uploader) {
  private readonly endpoint: string;

  /** How long the endpoint call waits. */
  private readonly requestTimeout: Duration;

  /** How long the signed `PUT` of the bytes waits. */
  private readonly uploadTimeout: Duration;

  /**
   * @param config - where to ask for a signed URL (`uploadEndpoint`) and how long each call waits.
   */
  constructor(config: MediaConfig) {
    super();
    this.endpoint = config.uploadEndpoint;
    this.requestTimeout = config.requestTimeout;
    this.uploadTimeout = config.uploadTimeout;
  }

  /** Asks for a signed URL for `file`, puts the bytes there and returns the token. */
  async upload(file: Blob, bucket: string | null): Promise<Upload> {
    const signed = await askForUpload(this.endpoint, file, bucket, this.requestTimeout);
    const put = await sendUploadRequest(
      signed.url,
      { method: "PUT", headers: signed.headers, body: file },
      { name: "media.upload_put", timeout: this.uploadTimeout },
    );
    if (!put.ok) throw UploadFailedError.create({ status: put.status, serviceCode: null });
    return signed.upload;
  }
}
