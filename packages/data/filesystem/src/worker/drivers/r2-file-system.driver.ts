/**
 * Stackra file contract:
 * Purpose: the R2 binding driver of the `FileSystem` port (`filesystem.disk: "r2"`), for a Workers service: reads and
 *          writes the R2 bucket bound as `filesystem.r2.binding` (`get`, `put`, `head`, `delete`, `list`), streams large
 *          files both ways without buffering them whole (a read is the object's body stream; a streamed write is a
 *          multipart upload in equal 8 MiB parts, one `put` when shorter), moves by copy then delete, and answers `url`
 *          from `filesystem.url` (a public bucket or custom domain).
 * Boundary: a binding cannot presign, so `temporaryUrl` and `signUpload` sign with the S3-compatible API only when
 *           `filesystem.r2.presign` is `s3` (SigV4 over WebCrypto, `presignS3Url`, with the `s3` disk's bucket, region
 *           and endpoint config, and the credential pair read from the secret store under the names in
 *           `filesystem.r2.credentials`, the same names the engine target's `s3` disk reads); with `none` they throw a
 *           `TypeError` naming the setting. Keys are refused when they hold a `..` segment, as every disk does
 *           (`normalizePath`). A missing binding fails the boot with a `TypeError` naming it (`r2BucketOf`). A missing
 *           object is a `FileNotFoundError`; any other store error is rethrown as it is. R2 has no per-object lock, so a
 *           write with `retainUntil` is refused (`RetentionUnsupportedError`) rather than stored unlocked. A failed
 *           multipart upload is aborted, so no part is left billed or visible. The engine target keeps `s3` (which
 *           already reaches R2 by endpoint).
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0222 (files and disks; decision 2: presigned uploads); ADR 0413
 *                     (streamed writes); ADR 0173 (secrets come from the store, never config values).
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { Duration } from "@stackra/contracts";

import type { FilesystemConfig } from "#config/filesystem.config";
import { byteChunks } from "#contracts/functions/byte-chunks.function";
import { concatBytes } from "#contracts/functions/concat-bytes.function";
import { FileSystem } from "#contracts/ports/file-system.port";
import type { FileStat } from "#contracts/types/file-stat.type";
import type { SignedUpload } from "#contracts/types/signed-upload.type";
import type { UploadRequest } from "#contracts/types/upload-request.type";
import type { WriteOptions } from "#contracts/types/write-options.type";
import type { WriteStreamSource } from "#contracts/types/write-stream-source.type";
import { FileNotFoundError } from "#core/errors/file-not-found.error";
import { RetentionUnsupportedError } from "#core/errors/retention-unsupported.error";
import { normalizePath } from "#core/functions/normalize-path.function";
import { normalizePrefix } from "#core/functions/normalize-prefix.function";
import { publicUrl } from "#core/functions/public-url.function";
import { presignS3Url } from "#worker/functions/presign-s3-url.function";
import { r2BucketOf } from "#worker/functions/r2-bucket-of.function";
import type { R2BucketLike } from "#worker/types/r2-bucket-like.type";

/** The size of every part of a multipart upload but the last: above R2's 5 MiB floor, equal as R2 requires. */
const PART_SIZE = 8 * 1024 * 1024;

/** The R2 `httpMetadata` of a write: the media type, when the caller gave one. */
function metadataOf(options: WriteOptions | undefined): {
  httpMetadata?: { contentType: string };
} {
  return options?.contentType === undefined
    ? {}
    : { httpMetadata: { contentType: options.contentType } };
}

/** Whole seconds of `duration`, rounded up, as a presigned URL takes them. */
const secondsOf = (duration: Duration): number =>
  Math.ceil(Duration.toMilliseconds(duration) / 1000);

/**
 * Keeps files in an R2 bucket through its Worker binding.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { filesystem: { disk: r2, r2: { binding: FILES } } }
 */
export class R2FileSystemDriver extends Driver(FileSystem) {
  /** The binding name, the presign mode and the public URL (`filesystem.r2`, `filesystem.url`). */
  protected readonly config: FilesystemConfig;

  /** The bound bucket. */
  private readonly bucket: R2BucketLike;

  /** Where the presigning credential pair is read from, by the names in `filesystem.r2.credentials`. */
  private readonly secrets: SecretStore;

  /**
   * @param config - `filesystem.r2` names the binding, the presign mode and the credential names; `filesystem.s3` is
   *                 the S3-compatible API presigning signs for; `filesystem.url` is the public base URL.
   * @param secrets - the secret store the presigning credentials come from.
   * @throws TypeError when the Worker has no R2 bucket bound as `filesystem.r2.binding`.
   */
  constructor(config: FilesystemConfig, secrets: SecretStore) {
    super();
    this.config = config;
    this.secrets = secrets;
    this.bucket = r2BucketOf(config.r2.binding);
  }

  /** Whether an object is stored under `path` (a HEAD). */
  async exists(path: string): Promise<boolean> {
    return (await this.bucket.head(normalizePath(path))) !== null;
  }

  /** The bytes of the object under `path`. */
  async read(path: string): Promise<Uint8Array> {
    const key = normalizePath(path);
    const object = await this.bucket.get(key);
    if (object === null) throw FileNotFoundError.create({ path: key });
    return new Uint8Array(await new Response(object.body).arrayBuffer());
  }

  /** The object under `path` as its body stream; a missing object rejects before the stream. */
  override async readStream(path: string): Promise<ReadableStream<Uint8Array>> {
    const key = normalizePath(path);
    const object = await this.bucket.get(key);
    if (object === null) throw FileNotFoundError.create({ path: key });
    return object.body;
  }

  /**
   * Puts `contents` under `path`; R2 replaces an object atomically.
   *
   * @throws RetentionUnsupportedError when `options.retainUntil` is set: R2 has no per-object lock.
   */
  async write(path: string, contents: Uint8Array | string, options?: WriteOptions): Promise<void> {
    const key = normalizePath(path);
    this.refuseRetention(options);
    await this.bucket.put(key, contents, metadataOf(options));
  }

  /**
   * Uploads what `contents` yields under `path` in `PART_SIZE` parts, holding at most one part in memory; a stream
   * shorter than one part is one `put`. The object appears only when the upload completes, and a failure aborts it.
   *
   * @throws RetentionUnsupportedError when `options.retainUntil` is set: R2 has no per-object lock.
   */
  override async writeStream(
    path: string,
    contents: WriteStreamSource,
    options?: WriteOptions,
  ): Promise<void> {
    const key = normalizePath(path);
    this.refuseRetention(options);
    let pending: Uint8Array[] = [];
    let size = 0;
    let upload: Awaited<ReturnType<R2BucketLike["createMultipartUpload"]>> | undefined;
    const parts: { readonly partNumber: number; readonly etag: string }[] = [];
    const send = async (body: Uint8Array) => {
      upload ??= await this.bucket.createMultipartUpload(key, metadataOf(options));
      parts.push(await upload.uploadPart(parts.length + 1, body));
    };
    try {
      for await (const chunk of byteChunks(contents)) {
        pending.push(chunk);
        size += chunk.byteLength;
        while (size >= PART_SIZE) {
          const joined = concatBytes(pending);
          const rest = joined.subarray(PART_SIZE);
          pending = rest.byteLength > 0 ? [rest] : [];
          size = rest.byteLength;
          await send(joined.subarray(0, PART_SIZE));
        }
      }
      if (upload === undefined) {
        await this.bucket.put(key, concatBytes(pending), metadataOf(options));
        return;
      }
      if (size > 0) await send(concatBytes(pending));
      await upload.complete(parts);
    } catch (error) {
      // The upload's own error is the one to report, never an abort failure on top of it.
      if (upload !== undefined) await upload.abort().catch(() => undefined);
      throw error;
    }
  }

  /**
   * Copies the object under `from` to `to`, keeping its media type, then deletes `from`: a small object through memory,
   * a large one streamed through a multipart upload, so the isolate never holds it whole. Moving a key onto itself
   * changes nothing.
   */
  override async move(from: string, to: string): Promise<void> {
    const source = normalizePath(from);
    const target = normalizePath(to);
    const head = await this.bucket.head(source);
    if (head === null) throw FileNotFoundError.create({ path: source });
    if (source === target) return;
    const contentType = head.httpMetadata?.contentType;
    const options = contentType === undefined ? {} : { contentType };
    if (head.size <= PART_SIZE) await this.write(target, await this.read(source), options);
    else await this.writeStream(target, await this.readStream(source), options);
    await this.bucket.delete(source);
  }

  /** Removes the object under `path`; false when there was none (R2's delete does not say, so it asks first). */
  async delete(path: string): Promise<boolean> {
    const key = normalizePath(path);
    if ((await this.bucket.head(key)) === null) return false;
    await this.bucket.delete(key);
    return true;
  }

  /** Every key starting with `prefix`, sorted, following every page of the listing. */
  async list(prefix = ""): Promise<string[]> {
    const keys: string[] = [];
    const under = normalizePrefix(prefix);
    let cursor: string | undefined;
    do {
      const page = await this.bucket.list({
        prefix: under,
        ...(cursor === undefined ? {} : { cursor }),
      });
      for (const object of page.objects) keys.push(object.key);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor !== undefined);
    keys.sort();
    return keys;
  }

  /** The size, upload time and media type of the object under `path` (a HEAD). */
  async stat(path: string): Promise<FileStat> {
    const key = normalizePath(path);
    const head = await this.bucket.head(key);
    if (head === null) throw FileNotFoundError.create({ path: key });
    return {
      path: key,
      size: head.size,
      lastModified: head.uploaded,
      contentType: head.httpMetadata?.contentType ?? null,
    };
  }

  /** The configured base URL (a public bucket or custom domain) followed by the key. */
  url(path: string): string {
    return publicUrl(this.config.url, path);
  }

  /**
   * A SigV4 presigned GET of `path` through the bucket's S3 API, valid for `expiresIn` rounded up to whole seconds.
   *
   * @throws TypeError when `filesystem.r2.presign` is not `s3`, the bucket is unset or a credential secret is missing.
   * @throws RangeError when `expiresIn` is longer than seven days (the SigV4 limit).
   */
  async temporaryUrl(path: string, expiresIn: Duration): Promise<string> {
    return this.presign("GET", normalizePath(path), expiresIn);
  }

  /**
   * A SigV4 presigned `PUT` of `path` that signs the content type, valid for `expiresIn` rounded up to whole seconds.
   *
   * @throws TypeError when `filesystem.r2.presign` is not `s3`, the bucket is unset or a credential secret is missing.
   * @throws RangeError when `expiresIn` is longer than seven days (the SigV4 limit).
   */
  override async signUpload(path: string, request: UploadRequest): Promise<SignedUpload> {
    const headers = { "content-type": request.contentType };
    const url = await this.presign("PUT", normalizePath(path), request.expiresIn, headers);
    return { url, method: "PUT", headers };
  }

  /**
   * Refuses a retained write.
   *
   * @throws RetentionUnsupportedError when `options.retainUntil` is set.
   */
  private refuseRetention(options: WriteOptions | undefined): void {
    if (options?.retainUntil !== undefined) throw RetentionUnsupportedError.create({ disk: "r2" });
  }

  /**
   * A presigned URL of `key` through the S3-compatible API, by `filesystem.r2.presign`.
   *
   * @throws TypeError when presigning is off, the bucket is unset or a credential secret is missing.
   */
  private async presign(
    method: "GET" | "PUT",
    key: string,
    expiresIn: Duration,
    headers?: Readonly<Record<string, string>>,
  ): Promise<string> {
    const { presign, credentials } = this.config.r2;
    if (presign !== "s3")
      throw new TypeError(
        `The r2 disk cannot presign URLs while filesystem.r2.presign is "${presign}": set it to "s3" with the bucket's S3 API in filesystem.s3 and its token's secrets named by filesystem.r2.credentials`,
      );
    const { bucket, region, endpoint, forcePathStyle } = this.config.s3;
    if (bucket === "")
      throw new TypeError("The r2 disk presigns through the S3 API: set `filesystem.s3.bucket`");
    const accessKeyId = this.secrets.get(credentials.accessKeyId);
    const secretAccessKey = this.secrets.get(credentials.secretAccessKey);
    if (accessKeyId === undefined || accessKeyId === "")
      throw new TypeError(
        `The r2 disk presigns with the secret ${credentials.accessKeyId} (filesystem.r2.credentials.accessKeyId), which is not set`,
      );
    if (secretAccessKey === undefined || secretAccessKey === "")
      throw new TypeError(
        `The r2 disk presigns with the secret ${credentials.secretAccessKey} (filesystem.r2.credentials.secretAccessKey), which is not set`,
      );
    return presignS3Url({
      method,
      bucket,
      key,
      region,
      endpoint,
      forcePathStyle,
      accessKeyId,
      secretAccessKey,
      expiresIn: secondsOf(expiresIn),
      ...(headers === undefined ? {} : { headers }),
      now: new Date(),
    });
  }
}
