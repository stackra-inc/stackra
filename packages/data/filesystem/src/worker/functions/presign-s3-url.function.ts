/**
 * Stackra file contract:
 * Purpose: `presignS3Url(request)`, an AWS Signature Version 4 query-string presigned URL for one `GET` or `PUT` of an
 *          S3-compatible bucket (R2's S3 API, AWS S3, MinIO): what the `r2` disk answers `temporaryUrl` and
 *          `signUpload` with when `filesystem.r2.presign` is `s3`, because a Worker binding cannot presign.
 * Boundary: WebCrypto only (`crypto.subtle` SHA-256 and HMAC), no AWS SDK, so it runs in workerd and in Node alike. The
 *           payload is `UNSIGNED-PAYLOAD` (the client's bytes are not known when signing); `host` is always signed and
 *           every header in `request.headers` is signed too, so a client that sends another content type is refused by
 *           the store. Keys are encoded per segment (RFC 3986, `/` kept); query values fully. The secret key never
 *           leaves this function and never appears in the URL or an error.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0222 (decision 2: presigned uploads); AWS SigV4 (query-string auth).
 */
import type { S3PresignRequest } from "#worker/types/s3-presign-request.type";

/** The longest a SigV4 presigned URL may live, in seconds (seven days). */
const MAX_EXPIRES = 604_800;

/** The signing algorithm name SigV4 writes in the URL and the string to sign. */
const ALGORITHM = "AWS4-HMAC-SHA256";

const encoder = new TextEncoder();

/** `bytes` as lower-case hex. */
function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The SHA-256 of `text`, as lower-case hex. */
async function sha256Hex(text: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}

/** The HMAC-SHA256 of `text` under `key`. */
async function hmac(key: BufferSource, text: string): Promise<ArrayBuffer> {
  const imported = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", imported, encoder.encode(text));
}

/** `text` percent-encoded as SigV4 wants (RFC 3986 unreserved kept), keeping `/` when `keepSlash`. */
function encode(text: string, keepSlash: boolean): string {
  const encoded = encodeURIComponent(text).replaceAll(
    /[!'()*]/g,
    (character) => `%${character.codePointAt(0)?.toString(16).toUpperCase() ?? ""}`,
  );
  return keepSlash ? encoded.replaceAll("%2F", "/") : encoded;
}

/**
 * The presigned URL of `request`.
 *
 * @throws RangeError when `expiresIn` is not a whole number of seconds from 1 to 604800, or the endpoint is not a URL.
 * @example
 * const url = await presignS3Url({ method: "GET", bucket, key, region: "auto", endpoint, forcePathStyle: false,
 *   accessKeyId, secretAccessKey, expiresIn: 600, now: new Date() });
 */
export async function presignS3Url(request: S3PresignRequest): Promise<string> {
  const { method, bucket, key, region, forcePathStyle, accessKeyId, secretAccessKey, now } =
    request;
  if (
    !Number.isInteger(request.expiresIn) ||
    request.expiresIn < 1 ||
    request.expiresIn > MAX_EXPIRES
  )
    throw new RangeError(
      `A presigned URL lives from 1 second to 7 days (604800 s), got ${request.expiresIn} s`,
    );
  let endpoint: URL;
  try {
    endpoint = new URL(request.endpoint ?? `https://s3.${region}.amazonaws.com`);
  } catch {
    throw new RangeError(
      `"${request.endpoint}" is not an S3 endpoint URL (filesystem.s3.endpoint)`,
    );
  }
  const base = endpoint.pathname.replace(/\/+$/, "");
  const host = forcePathStyle ? endpoint.host : `${bucket}.${endpoint.host}`;
  const path = forcePathStyle ? `${base}/${bucket}/${key}` : `${base}/${key}`;
  const canonicalUri = encode(path, true);
  const amzDate = now.toISOString().replaceAll(/[:-]|\.\d{3}/g, "");
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;
  const headers = new Map<string, string>([["host", host]]);
  for (const [name, value] of Object.entries(request.headers ?? {}))
    headers.set(name.toLowerCase(), value.trim());
  const names = [...headers.keys()];
  names.sort();
  const signedHeaders = names.join(";");
  // already in code-point order: Algorithm, Credential, Date, Expires, SignedHeaders
  const parameters: readonly (readonly [string, string])[] = [
    ["X-Amz-Algorithm", ALGORITHM],
    ["X-Amz-Credential", `${accessKeyId}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(request.expiresIn)],
    ["X-Amz-SignedHeaders", signedHeaders],
  ];
  const query = parameters
    .map(([name, value]) => `${encode(name, false)}=${encode(value, false)}`)
    .join("&");
  const canonicalHeaders = names.map((name) => `${name}:${headers.get(name) ?? ""}\n`).join("");
  const canonicalRequest = [
    method,
    canonicalUri,
    query,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = [ALGORITHM, amzDate, scope, await sha256Hex(canonicalRequest)].join("\n");
  const dayKey = await hmac(encoder.encode(`AWS4${secretAccessKey}`), day);
  const regionKey = await hmac(dayKey, region);
  const serviceKey = await hmac(regionKey, "s3");
  const signingKey = await hmac(serviceKey, "aws4_request");
  const signature = hex(await hmac(signingKey, stringToSign));
  return `${endpoint.protocol}//${host}${canonicalUri}?${query}&X-Amz-Signature=${signature}`;
}
