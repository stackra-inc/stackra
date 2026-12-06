/**
 * Stackra file contract:
 * Purpose: `S3PresignRequest`, what `presignS3Url` signs: the method, the bucket and key, where the S3-compatible API
 *          answers (region, endpoint, addressing), the credential pair, how long the URL lives, the headers the client
 *          must send exactly, and the signing time.
 * Boundary: a type only. The secret key is held only for the signing call and never logged or put in the URL (only the
 *           access key id appears, as SigV4 requires).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0222 (decision 2: presigned uploads).
 */

/** One URL to presign. */
export interface S3PresignRequest {
  /** `GET` to read, `PUT` to upload. */
  readonly method: "GET" | "PUT";

  /** The bucket name. */
  readonly bucket: string;

  /** The object key, already normalised (`normalizePath`). */
  readonly key: string;

  /** The signing region; `auto` for R2. */
  readonly region: string;

  /** The API endpoint (`https://<account>.r2.cloudflarestorage.com`); `null` for AWS in `region`. */
  readonly endpoint: string | null;

  /** Path-style addressing (`<endpoint>/<bucket>/<key>`) instead of a bucket host. */
  readonly forcePathStyle: boolean;

  /** The access key id. */
  readonly accessKeyId: string;

  /** The secret access key; used for signing only. */
  readonly secretAccessKey: string;

  /** How long the URL is valid, in whole seconds (1 to 604800, the SigV4 limit). */
  readonly expiresIn: number;

  /** Headers the client must send with exactly these values (`content-type` of an upload), by lower-case name. */
  readonly headers?: Readonly<Record<string, string>>;

  /** The signing time. */
  readonly now: Date;
}
