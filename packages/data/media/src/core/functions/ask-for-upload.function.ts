/**
 * Stackra file contract:
 * Purpose: `askForUpload`, the first step of every client uploader: asks the media module's upload endpoint (the
 *          `http` uploader's `upload.create`, the `tus` uploader's `upload.create_resumable`) for an upload of one file
 *          into a bucket, and answers the token, the URL and the headers the service gave.
 * Boundary: internal to this package (the `http` and `tus` uploader drivers use it). The call carries the session
 *           cookie (`credentials: "include"`) and the file's bucket, media type and size, never its bytes (ADR 0222
 *           decision 2). The service's answer is parsed, so a malformed one is a refusal, never a token built from it.
 *           Every failure is an `UploadFailedError`, with the service's refusal code when its body is an error
 *           envelope; neither the file nor a URL is ever logged or put in an error.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2); ADR 0142 (drivers behind a port); ADR 0294 (decision 16); ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import type { Duration } from "@stackra/contracts";
import { z } from "zod";

import { UploadFailedError } from "#core/errors/upload-failed.error";
import { sendUploadRequest } from "#core/functions/send-upload-request.function";
import type { AskedUpload } from "#core/types/asked-upload.type";
import { Upload } from "#core/values/upload.value";

/**
 * The part of an upload endpoint's answer the client needs: where to send the bytes (`url`, with `headers`), then the
 * token it hands to the claiming action (`upload`). Any other field (`method`, `expiresAt`) is dropped.
 */
const UPLOAD_ANSWER = z.object({
  url: z.string().min(1),
  headers: z.record(z.string(), z.string()),
  upload: Upload.schema,
});

/** The refusal for a failed answer, with the service's refusal code when its body is an error envelope. */
async function failureOf(response: Response): Promise<UploadFailedError> {
  const body: unknown = await response.json().catch(() => null);
  const code = (body as { code?: unknown } | null)?.code;
  return UploadFailedError.create({
    status: response.status,
    serviceCode: typeof code === "string" ? code : null,
  });
}

/**
 * Asks `endpoint` for an upload of `file` into `bucket` (`null`: the member's only bucket).
 *
 * @param timeout - how long the call waits for the service's answer (`MediaConfig.requestTimeout`).
 * @returns the token, where to send the bytes and the headers to send them with, exactly as the service gave them.
 * @throws UploadFailedError when no response arrives (status 0, also when none comes within `timeout`), the service refuses (its status and refusal code),
 *         or its answer is malformed (its status, no service code).
 * @example
 * const { upload, url, headers } = await askForUpload("/api/uploads", file, "catalogue.product_images");
 */
export async function askForUpload(
  endpoint: string,
  file: Blob,
  bucket: string | null,
  timeout: Duration,
): Promise<AskedUpload> {
  const asked = await sendUploadRequest(
    endpoint,
    {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ bucket, mediaType: file.type, size: file.size }),
    },
    { name: "media.upload_ask", timeout },
  );
  if (!asked.ok) throw await failureOf(asked);
  const answer = UPLOAD_ANSWER.safeParse(await asked.json().catch(() => null));
  if (!answer.success) throw UploadFailedError.create({ status: asked.status, serviceCode: null });
  return answer.data;
}
