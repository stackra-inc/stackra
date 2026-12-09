/**
 * Stackra file contract:
 * Purpose: the tus `Uploader` (`uploader: "tus"`): asks the media module's `upload.create_resumable` endpoint
 *          (`media.resumableUploadEndpoint`) for a resumable upload, starts it on the tus server with the headers the
 *          service gave, sends the bytes in `PATCH` chunks of `media.tus.chunkBytes`, and after a failed request pauses
 *          (`media.tus.retryDelaysMs`), asks the server how far it got (`HEAD`) and resumes from there. Returns the
 *          token once the server holds every byte.
 * Boundary: the bytes never pass through a service (ADR 0222 decision 2): they go to the tus server (tusd), which
 *           writes them to the store. The endpoint call carries the session cookie (`credentials: "include"`); the tus
 *           requests carry only the tus headers. Resumes within one `upload` call (a network drop, a tus server
 *           restart, a busy or locked upload); the creation `POST` is never repeated, since the service admits each
 *           upload once. Every answer is checked: a malformed service answer, a missing `Location`, an offset that
 *           does not move forward or passes the file's size is a refusal. Every failure is an `UploadFailedError`;
 *           neither the file nor a URL is ever logged or put in an error. The endpoint call and the network
 *           failures of the creation `POST` are the shared `askForUpload` and `sendUploadRequest`; each answer's
 *           offset is read by `tusOffsetOf`. Every request goes through `outboundFetch`, sent once (`attempts: 1`):
 *           the driver's own pauses and `HEAD` resume are the retry policy, so the transport adds none. The creation
 *           `POST` and the offset `HEAD` wait `media.requestTimeout` (10 s by default); a `PATCH` chunk, which answers
 *           only after its bytes are sent, waits `media.uploadTimeout` (5 min by default). A request that times out is
 *           a failed request: the driver pauses, asks the server's offset and resumes.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2: tus uploads); ADR 0142 (drivers behind a port); ADR 0294 (decision 16);
 *                     ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Driver } from "@stackra/container";
import type { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import type { MediaConfig } from "#config/media.config";
import { TUS_VERSION } from "#core/constants/tus-version.constant";
import { UploadFailedError } from "#core/errors/upload-failed.error";
import { askForUpload } from "#core/functions/ask-for-upload.function";
import { sendUploadRequest } from "#core/functions/send-upload-request.function";
import { tusOffsetOf } from "#core/functions/tus-offset-of.function";
import { Uploader } from "#core/ports/uploader.port";
import type { Upload } from "#core/values/upload.value";

/** tus answers worth a retry besides a server failure: offset conflict, locked, too many requests, checksum mismatch. */
const RETRYABLE = new Set([409, 423, 429, 460]);

/**
 * `outboundFetch` bounded by `timeout`, with a failure (a network failure, or no answer in time) answered as `null` so
 * the caller can pause and resume. Sent once: the caller's pauses are the retry policy.
 */
async function attempt(
  url: string,
  init: RequestInit,
  name: string,
  timeout: Duration,
): Promise<Response | null> {
  try {
    return await outboundFetch(url, { ...init, name, timeout, attempts: 1 });
  } catch {
    return null;
  }
}

/** The refusal for a tus answer of `status` (0 when no usable answer arrived), keeping what caused it, if anything. */
const refused = (status: number, cause?: unknown): UploadFailedError =>
  UploadFailedError.create({ status, serviceCode: null }, { cause });

/** `reference` resolved against `base`, itself resolved against the page in a browser. */
function resolved(reference: string, base: string): string {
  const page = (globalThis as { location?: { href?: string } }).location?.href;
  try {
    return new URL(reference, new URL(base, page)).href;
  } catch (error) {
    // a `Location` that is not a URL: no request can follow it
    throw refused(0, error);
  }
}

/**
 * Uploads through a tus server, resuming after a failed request.
 *
 * @example
 * // runway.yaml (web app): config.media: { uploader: tus, tus: { endpoint: https://uploads.example.com/files/ } }
 * const upload = await container.get(Uploader).upload(file, "library.videos");
 */
export class TusUploaderDriver extends Driver(Uploader) {
  private readonly endpoint: string;

  private readonly chunkBytes: number;

  private readonly retryDelaysMs: readonly number[];

  /** How long the calls that carry no file bytes wait (the ask, the creation and the offset `HEAD`). */
  private readonly requestTimeout: Duration;

  /** How long a `PATCH` chunk waits. */
  private readonly uploadTimeout: Duration;

  /**
   * @param config - where to ask for a resumable upload (`resumableUploadEndpoint`), how to send it (`tus`) and how
   *                 long each call waits (`requestTimeout`, `uploadTimeout`).
   */
  constructor(config: MediaConfig) {
    super();
    this.endpoint = config.resumableUploadEndpoint;
    this.chunkBytes = config.tus.chunkBytes;
    this.retryDelaysMs = [...config.tus.retryDelaysMs];
    this.requestTimeout = config.requestTimeout;
    this.uploadTimeout = config.uploadTimeout;
  }

  /** Asks for a resumable upload of `file`, sends its bytes to the tus server and returns the token. */
  async upload(file: Blob, bucket: string | null): Promise<Upload> {
    const answer = await askForUpload(this.endpoint, file, bucket, this.requestTimeout);
    const location = await this.start(answer.url, answer.headers, file.size);
    await this.transfer(location, file);
    return answer.upload;
  }

  /** Creates the upload on the tus server and returns its URL. Never retried: the service admits an upload once. */
  private async start(
    url: string,
    headers: Readonly<Record<string, string>>,
    size: number,
  ): Promise<string> {
    const created = await sendUploadRequest(
      url,
      {
        method: "POST",
        headers: { ...headers, "tus-resumable": TUS_VERSION, "upload-length": String(size) },
      },
      { name: "media.tus_create", timeout: this.requestTimeout },
    );
    if (created.status !== 201) throw refused(created.status);
    const location = created.headers.get("location");
    if (location === null || location === "") throw refused(created.status);
    return resolved(location, url);
  }

  /**
   * Sends `file` from offset 0 until the server holds every byte. After a failed request it pauses, asks the server
   * for its offset and goes on from there; it gives up when the pauses run out without progress.
   */
  private async transfer(location: string, file: Blob): Promise<void> {
    let offset = 0;
    let failures = 0;
    let stale = false;
    while (stale || offset < file.size) {
      const response = stale
        ? // oxlint-disable-next-line no-await-in-loop -- tus sends one request at a time, each after the last
          await attempt(
            location,
            {
              method: "HEAD",
              headers: { "tus-resumable": TUS_VERSION, "cache-control": "no-store" },
            },
            "media.tus_offset",
            this.requestTimeout,
          )
        : // oxlint-disable-next-line no-await-in-loop -- tus sends one request at a time, each after the last
          await attempt(
            location,
            {
              method: "PATCH",
              headers: {
                "tus-resumable": TUS_VERSION,
                "upload-offset": String(offset),
                "content-type": "application/offset+octet-stream",
              },
              body: file.slice(offset, offset + this.chunkBytes),
            },
            "media.tus_chunk",
            this.uploadTimeout,
          );
      if (response !== null && response.ok) {
        const next = tusOffsetOf(response);
        if (next === null || next > file.size || (!stale && next <= offset))
          throw refused(response.status);
        if (next > offset) failures = 0;
        offset = next;
        stale = false;
        continue;
      }
      const status = response?.status ?? 0;
      if (response !== null && !RETRYABLE.has(status) && status < 500) throw refused(status);
      const pause = this.retryDelaysMs[failures];
      if (pause === undefined) throw refused(status);
      failures += 1;
      // oxlint-disable-next-line no-await-in-loop -- the pause before the next try is the point
      await new Promise<void>((resume) => {
        setTimeout(resume, pause);
      });
      stale = true;
    }
  }
}
