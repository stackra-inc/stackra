/**
 * Stackra file contract:
 * Purpose: `AskedUpload`, what `askForUpload` answers a client uploader: the token, where to send the bytes (the
 *          signed URL of the `http` uploader, the tus server's creation URL of the `tus` uploader) and the headers to
 *          send them with.
 * Boundary: a type only, internal to this package; parsed from the service's answer, never built from client input.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2).
 */
import type { Upload } from "#core/values/upload.value";

/** An upload the service granted, as the client uploader reads it. */
export interface AskedUpload {
  /** The token to send to the claiming action. */
  readonly upload: Upload;

  /** Where the client sends the bytes. */
  readonly url: string;

  /** The headers to send them with, exactly as given. */
  readonly headers: Readonly<Record<string, string>>;
}
