/**
 * Stackra file contract:
 * Purpose: the HTTP `Uploader` (`uploader: "http"`): asks the media module's `upload.create` endpoint
 *          (`media.uploadEndpoint`) for a signed URL, puts the file's bytes straight to the store with the signed
 *          headers, and returns the token.
 * Boundary: the bytes never pass through a service (ADR 0222 decision 2). The endpoint call carries the session cookie
 *           (`credentials: "include"`); the store call carries nothing but the signed headers. The service's answer is
 *           parsed, so a malformed one is a refusal, never a token built from it. Every failure is an
 *           `UploadFailedError`; neither the file nor the signed URL is ever logged or put in an error. The endpoint
 *           call and the network failures are the shared `askForUpload` and `sendUploadRequest`.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2); ADR 0142 (drivers behind a port); ADR 0294 (decision 16).
 */
import { Driver } from "@stackra/container";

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

  /**
   * @param config - where to ask for a signed URL (`uploadEndpoint`).
   */
  constructor(config: MediaConfig) {
    super();
    this.endpoint = config.uploadEndpoint;
  }

  /** Asks for a signed URL for `file`, puts the bytes there and returns the token. */
  async upload(file: Blob, bucket: string | null): Promise<Upload> {
    const signed = await askForUpload(this.endpoint, file, bucket);
    const put = await sendUploadRequest(signed.url, {
      method: "PUT",
      headers: signed.headers,
      body: file,
    });
    if (!put.ok) throw UploadFailedError.create({ status: put.status, serviceCode: null });
    return signed.upload;
  }
}
