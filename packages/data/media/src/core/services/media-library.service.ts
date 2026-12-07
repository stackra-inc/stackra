/**
 * Stackra file contract:
 * Purpose: `MediaLibrary`, the platform service of server-side media: issues signed uploads into a bucket
 *          (`createUpload`) and resumable tus uploads (`createResumableUpload`, started by the tus server only after
 *          `admitResumableUpload`, its claim window renewed by `finishResumableUpload`), claims a finished upload for a
 *          bucket (`claim`), stores bytes the server made (`store`), and links a private file (`temporaryUrl`, or
 *          `temporaryUrlOf` from a stored path of a bucket), with the malware scan gate in front of each file it places
 *          or links.
 * Boundary: a client's bytes never pass through it as a request body (ADR 0222 decision 2): `claim` reads the
 *           staged upload from the disk, bounded by the bucket's `maxBytes`; only `store` takes bytes, the server's own,
 *           under the same bucket rules a claim applies. The client puts its bytes to `uploads/<id>` on the
 *           `FileSystem` disk through a signed URL (`FileSystem.signUpload`), and the token itself carries only the id.
 *           What the server must remember about the upload (the bucket key and the expiry) it writes itself beside it,
 *           as `uploads/<id>.json`, so every disk works, an Encore bucket included, which signs no metadata (ADR 0465;
 *           before stackra-226 it was signed metadata on the old `MediaDisk`). `claim` trusts nothing the client sent
 *           but the id: it reads that record and what the store received, refuses a foreign bucket, an expired token,
 *           a missing object and a file the bucket does not take (deleting that file and its record), then places it at
 *           `<visibility>/<bucket>/<id>.<ext>` and deletes the upload and its record. A second claim of the same token
 *           finds no record and is refused. Keeps no state of its own. The local and Electron disks cannot sign
 *           uploads, so `createUpload` refuses on them.
 *           A tus upload goes to the tus server (tusd), which writes it under `uploads/` on the same disk: its record
 *           (`uploads/<id>.json`) also holds the media type and size checked at creation, whether the tus server
 *           started it and the key it stores it under; `admitResumableUpload` lets the tus server start it once (its
 *           pre-create hook) and names a fresh key per admission (`<id>.<random>`, never a valid upload id) and the
 *           media type to store it under, recording the key; its claim reads only `uploads/<key>`, takes the recorded
 *           media type (a tus server on a local disk records none), refuses as incomplete a file still short of the
 *           recorded size (kept, as a local tus directory grows it in place) and as rejected a larger one, and drops
 *           the tus server's `uploads/<key>.info` with the record.
 *           A tus upload lives `resumableUploadExpiresIn` (the transfer may take that long), not the signed-URL
 *           lifetime, and `finishResumableUpload` (the tus server's post-finish hook) keeps it claimable for at least
 *           `uploadExpiresIn` after its last byte. Neither hook places or links anything: a tus upload reaches a
 *           served path only through `claim`, and so only through the scan gate.
 *           The scan gate (ADR 0222: an unscanned file is never served): a file reaches a served path
 *           (`public/…`, `private/…`) only after the `FileScanner` called it `clean` where it waits under `uploads/`,
 *           which nothing serves (tusd runs with `-disable-download`). `infected` and `failed` delete it, its record
 *           and, for tus, tusd's `.info`, and refuse (`malware`, `unscannable`), so the upload can be neither claimed
 *           nor resumed; `pending` (GuardDuty has not tagged it yet) keeps it and its record and raises the retryable
 *           `ScanPendingError`, so the caller claims the same upload again later; a scanner that cannot be reached
 *           throws and keeps the upload. A signed `PUT` upload's claim reads the whole file and writes the very bytes
 *           it checked and scanned, because the signed URL stays valid and could replace the object mid-claim. A tus
 *           upload's claim reads only the first 64 bytes for the type check (from `readStream`), hands the scanner
 *           the size it stat'ed (so `guard_duty` vouches for the tagged object without reading it and `clamav`
 *           refuses one above its limit before reading it), and moves the file with the disk's own move, so a
 *           multi-gigabyte upload is not copied through the service (s3, gcs, local): one tusd upload at most writes
 *           a tus upload's key (no URL is ever signed for it, each admission names a fresh key, so two creation requests that race past the `started`
 *           check still land under two keys and only the recorded one is ever claimed, and tusd refuses bytes to a
 *           finished upload), and the claim stats the file again after the scan and treats any change of size or last
 *           write as not scanned yet (`ScanPendingError`), so the file moved is the file scanned. `temporaryUrl` links
 *           a file only when its record says `clean`, and scans a record without that verdict (one made before the
 *           gate) first. A file `store` stages while the scan is
 *           pending keeps its `retainUntil` in the record, and the later claim writes it with that retention.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decisions 1 to 3; Consequences: an unscanned file is never served); ADR 0354 (the
 *                     scanner per cloud); ADR 0294 (decisions 16 and 17); ADR 0263 (classes are the tokens);
 *                     ADR 0465 (one object-storage port).
 */
import { Service } from "@stackra/container";
import type { Clock, PublicId } from "@stackra/contracts";
import { Duration, Enum } from "@stackra/contracts";
import { FileNotFoundError } from "@stackra/filesystem";
import type { FileStat, FileSystem, WriteOptions } from "@stackra/filesystem/contracts";

import type { MediaConfig } from "#config/media.config";
import { ScanVerdict } from "#contracts/enums/scan-verdict.enum";
import type { FileScanner } from "#contracts/ports/file-scanner.port";
import type { BucketBase } from "#core/bases/bucket-base.base";
import { TUS_VERSION } from "#core/constants/tus-version.constant";
import { MediaType } from "#core/enums/media-type.enum";
import { FileBlockedError } from "#core/errors/file-blocked.error";
import { ScanPendingError } from "#core/errors/scan-pending.error";
import { UploadBucketMismatchError } from "#core/errors/upload-bucket-mismatch.error";
import { UploadExpiredError } from "#core/errors/upload-expired.error";
import { UploadIncompleteError } from "#core/errors/upload-incomplete.error";
import { UploadRejectedError } from "#core/errors/upload-rejected.error";
import { bucketKeyOf } from "#core/functions/bucket-key-of.function";
import { contentMatches } from "#core/functions/content-matches.function";
import { bucketOptionsOf } from "#core/functions/bucket-options-of.function";
import { filePathOf } from "#core/functions/file-path-of.function";
import { mintUploadId } from "#core/functions/mint-upload-id.function";
import type { AdmittedUpload } from "#core/types/admitted-upload.type";
import type { BucketClass } from "#core/types/bucket-class.type";
import type { BucketOptions } from "#core/types/bucket-options.type";
import type { MediaFile } from "#core/types/media-file.type";
import type { PendingUpload } from "#core/types/pending-upload.type";
import type { ResumableUpload } from "#core/types/resumable-upload.type";
import { Upload } from "#core/values/upload.value";

/** Where uploads wait for their claim. */
const UPLOADS = "uploads/";

/** How many leading bytes the content check reads: enough for every signature, an `ftyp` box's brands included. */
const HEAD = 64;

/**
 * What the server remembers about a signed `PUT` upload, written beside it as `uploads/<id>.json`: its bucket key, its
 * expiry, and, for bytes `store` staged while their scan was pending, the retention the claim writes them with.
 */
type PutRecord = {
  readonly bucket: string;
  readonly expires: string;
  readonly retainUntil?: string;
};

/**
 * What the server remembers about a tus upload: also the media type and size checked at creation, whether the tus
 * server started it, and the key it stores the bytes under (`uploads/<key>`), named at admission (`null` before).
 * A tus upload never carries a retention (only `store` stages one).
 */
type TusRecord = Omit<PutRecord, "retainUntil"> & {
  readonly transfer: "tus";
  readonly mediaType: MediaType;
  readonly size: number;
  readonly started: boolean;
  readonly key: string | null;
};

/** What the server remembers about one upload. */
type UploadRecord = PutRecord | TusRecord;

/** The refusal reason of a scan verdict that is neither `clean` nor `pending`. */
const BLOCKED = { infected: "malware", failed: "unscannable" } as const;

/** The media types a record may name. */
const MEDIA_TYPES: readonly string[] = Enum.values(MediaType);

/**
 * The form of the key a tus upload is stored under: its upload id, a dot and 32 random hex digits. The dot keeps it
 * from ever being an upload id, so no signed `PUT` upload, record or claim token can name it.
 */
const TUS_KEY = /^upl_[0-9a-z]{26}\.[0-9a-f]{32}$/;

/**
 * A fresh key for one admission of the tus upload `id`: `<id>.<32 random hex digits>`. Each admission gets its own,
 * so two tus uploads never share a key, even when two creation requests race past the `started` check.
 */
function mintTusKey(id: string): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `${id}.${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

/** The record of a staged upload, or `null` when there is none or it does not parse. */
async function recordOf(disk: FileSystem, path: string): Promise<UploadRecord | null> {
  let text: string;
  try {
    text = new TextDecoder().decode(await disk.read(path));
  } catch (error) {
    if (error instanceof FileNotFoundError) return null;
    throw error;
  }
  let record: Partial<Omit<TusRecord, "transfer" | "key">> & {
    transfer?: unknown;
    retainUntil?: unknown;
    key?: unknown;
  };
  try {
    record = (JSON.parse(text) ?? {}) as typeof record;
  } catch {
    return null;
  }
  if (typeof record.bucket !== "string" || typeof record.expires !== "string") return null;
  if (record.transfer === undefined)
    return {
      bucket: record.bucket,
      expires: record.expires,
      ...(typeof record.retainUntil === "string" ? { retainUntil: record.retainUntil } : {}),
    };
  if (
    record.transfer !== "tus" ||
    typeof record.mediaType !== "string" ||
    !MEDIA_TYPES.includes(record.mediaType) ||
    typeof record.size !== "number"
  )
    return null;
  // A started record names the key its bytes live under; one that names none, or no key of the tus form, is unreadable.
  const key = typeof record.key === "string" && TUS_KEY.test(record.key) ? record.key : null;
  if (record.started === true && key === null) return null;
  return {
    bucket: record.bucket,
    expires: record.expires,
    transfer: "tus",
    mediaType: record.mediaType,
    size: record.size,
    started: record.started === true,
    key,
  };
}

/**
 * The first `HEAD` bytes of the file under `path` (fewer when it is shorter), read from its stream, which is then
 * cancelled: a multi-gigabyte upload is never read whole for its signature.
 */
async function headOf(disk: FileSystem, path: string): Promise<Uint8Array> {
  const reader = (await disk.readStream(path)).getReader();
  const head = new Uint8Array(HEAD);
  let filled = 0;
  try {
    while (filled < HEAD) {
      const { done, value } = await reader.read();
      if (done) break;
      const taken = value.subarray(0, HEAD - filled);
      head.set(taken, filled);
      filled += taken.byteLength;
    }
  } finally {
    // Stops the download (an S3 GET body, a file handle); a stream already done cancels as a no-op.
    await reader.cancel().catch(() => undefined);
  }
  return head.subarray(0, filled);
}

/** Whether `record` is a tus upload's. */
const isTus = (record: UploadRecord): record is TusRecord => "transfer" in record;

/** The tus `Upload-Metadata` value naming the upload: `upload <base64 id>` (the id is ASCII). */
const tusMetadataOf = (id: string): string => `upload ${btoa(id)}`;

/** Whether two stats of one file describe the same write: the same size and the same last write, when known. */
const sameWrite = (before: FileStat, after: FileStat): boolean =>
  before.size === after.size &&
  (before.lastModified?.getTime() ?? null) === (after.lastModified?.getTime() ?? null);

/**
 * Whether a record's expiry (`expires`, ISO 8601) has passed at `now`. An unreadable expiry parses to NaN, which fails
 * the comparison, so it counts as passed: a damaged record is refused as expired, never trusted.
 */
const expiredAt = (expires: string, now: Date): boolean => !(Date.parse(expires) >= now.getTime());

/**
 * Issues and claims uploads.
 *
 * @example
 * // in an action: the client already put the file through a signed URL of the bucket, or through the tus server
 * const file = await this.media.claim(input.image, ProductImagesBucket);
 * product.images = [...product.images, { url: file.url, alt: input.alt }];
 */
export class MediaLibrary extends Service {
  private readonly disk: FileSystem;

  private readonly config: MediaConfig;

  private readonly clock: Clock;

  private readonly scanner: FileScanner;

  /**
   * @param disk - the store: the one `FileSystem` disk `filesystem.disk` picks.
   * @param config - the upload lifetimes (`uploadExpiresIn`, `resumableUploadExpiresIn`) and the tus server.
   * @param clock - the time source of expiry.
   * @param scanner - the malware scanner `media.scanner` picks; every file is scanned before it is placed or linked.
   */
  constructor(disk: FileSystem, config: MediaConfig, clock: Clock, scanner: FileScanner) {
    super();
    this.disk = disk;
    this.config = config;
    this.clock = clock;
    this.scanner = scanner;
  }

  /**
   * A signed upload of one file into `bucket`.
   *
   * @throws UploadRejectedError when the bucket does not accept `mediaType`, or `size` is not a whole number from 1 up
   *         to the bucket's `maxBytes`.
   * @throws TypeError when `bucket` does not extend `Bucket({...})`, or the disk cannot sign uploads (local, Electron).
   */
  async createUpload<B extends BucketBase>(
    bucket: BucketClass<B>,
    request: { readonly mediaType: MediaType; readonly size: number },
  ): Promise<PendingUpload<B>> {
    const key = this.admissibleKey(bucket, request);
    const id = mintUploadId();
    const lifetime = this.config.uploadExpiresIn;
    const expiresAt = this.expiryIn(lifetime);
    const target = await this.disk.signUpload(`${UPLOADS}${id}`, {
      contentType: request.mediaType,
      expiresIn: lifetime,
    });
    await this.writeRecord(id, { bucket: key, expires: expiresAt.toISOString() });
    return { ...target, upload: { id }, expiresAt };
  }

  /**
   * A resumable tus upload of one file into `bucket`: records the bucket, the media type, the size and the expiry
   * (`resumableUploadExpiresIn` from now: the transfer may take that long) beside `uploads/<id>`, and answers the tus
   * server's creation URL with the headers that start the upload. Works on every disk the tus server writes to (S3,
   * R2, MinIO, GCS, a local directory): nothing is signed. The finished file is claimed like any upload, through the
   * scan gate.
   *
   * @throws UploadRejectedError (from `admissibleKey`, the same rules as `createUpload`) for a media type the bucket
   *         does not take or a size that is not a whole number of bytes within its `maxBytes`.
   * @throws TypeError when `bucket` does not extend `Bucket({...})`.
   */
  async createResumableUpload<B extends BucketBase>(
    bucket: BucketClass<B>,
    request: { readonly mediaType: MediaType; readonly size: number },
  ): Promise<ResumableUpload<B>> {
    const key = this.admissibleKey(bucket, request);
    // the transfer may take this long: a signed `PUT` upload's lifetime would cut a slow multi-gigabyte one short
    const expiresAt = this.expiryIn(this.config.resumableUploadExpiresIn);
    const id = mintUploadId();
    await this.writeRecord(id, {
      bucket: key,
      expires: expiresAt.toISOString(),
      transfer: "tus",
      mediaType: request.mediaType,
      size: request.size,
      started: false,
      key: null,
    });
    return {
      upload: { id },
      url: this.config.tus.endpoint,
      headers: { "tus-resumable": TUS_VERSION, "upload-metadata": tusMetadataOf(id) },
      expiresAt,
    };
  }

  /**
   * Lets the tus server start the tus upload `id` of `size` bytes (its pre-create hook asks), once: marks it started,
   * records a fresh key (`<id>.<random>`) and answers that key for the tus server to store the bytes under, with the
   * media type from the record. The `started` check is a read then a write, so two creation requests that race can
   * both pass it; each still gets its own key, only the last one recorded is ever claimed, and so one tus upload at
   * most writes the bytes a claim scans and moves (the other is never served and expires under `uploads/`).
   *
   * @param id - the upload id the creation request named (tus `Upload-Metadata` `upload`); anything else is refused.
   * @param size - the length the creation request declared (`Upload-Length`); `null` when it deferred it.
   * @throws UploadIncompleteError when no tus upload waits under `id` (not an upload id, never created, a signed `PUT`
   *         upload, or already claimed).
   * @throws UploadExpiredError when the upload's lifetime has passed.
   * @throws UploadRejectedError when `size` is not the size checked at creation (`size`), or the tus server already
   *         started it (`started`).
   */
  async admitResumableUpload(id: string, size: number | null): Promise<AdmittedUpload> {
    const record = await this.tusRecordOf(id);
    if (expiredAt(record.expires, this.clock.now())) throw UploadExpiredError.create();
    if (record.started)
      throw UploadRejectedError.create({ bucket: record.bucket, reason: "started" });
    if (size !== record.size)
      throw UploadRejectedError.create({ bucket: record.bucket, reason: "size" });
    const key = mintTusKey(id);
    await this.writeRecord(id, { ...record, started: true, key });
    return { key, upload: id as PublicId<"upl">, mediaType: record.mediaType };
  }

  /**
   * Keeps the tus upload `id` the tus server just finished claimable for at least `uploadExpiresIn` from now (its
   * post-finish hook calls it): a transfer that took most of `resumableUploadExpiresIn` still leaves the client a full
   * claim window. Never shortens the expiry. It places nothing: the file stays under `uploads/` until a claim scans
   * it clean.
   *
   * @param id - the upload id the tus server stored it under (tus `MetaData` `upload`, set at admission).
   * @throws UploadIncompleteError when no tus upload the tus server started waits under `id`.
   * @throws UploadExpiredError when the upload's lifetime passed before it finished.
   */
  async finishResumableUpload(id: string): Promise<void> {
    const record = await this.tusRecordOf(id);
    if (!record.started) throw UploadIncompleteError.create();
    const now = this.clock.now();
    if (expiredAt(record.expires, now)) throw UploadExpiredError.create();
    // the claim window from now; an expiry already past it is kept (never shortened)
    const window = this.expiryIn(this.config.uploadExpiresIn, now);
    if (Date.parse(record.expires) >= window.getTime()) return;
    await this.writeRecord(id, { ...record, expires: window.toISOString() });
  }

  /**
   * Claims a finished upload for `bucket` and returns the stored file, scanned clean.
   *
   * @throws UploadIncompleteError when nothing waits under the token (never uploaded, already claimed, or not a token),
   *         or a tus upload holds fewer bytes than the size admitted at creation (kept: it is still arriving).
   * @throws UploadBucketMismatchError when the token was signed for another bucket.
   * @throws UploadExpiredError when the token's lifetime has passed.
   * @throws UploadRejectedError when the stored file's media type or size breaks the bucket's rules, its bytes are not
   *         that media type, or the scanner found a threat (`malware`) or could not scan it (`unscannable`); the file,
   *         its record and (tus) tusd's `.info` are deleted first.
   * @throws ScanPendingError when the scanner has not decided yet, or a tus upload changed while it was scanned; the
   *         upload is kept, so the same claim succeeds later.
   * @throws Error when the scanner cannot be reached; the upload is kept.
   */
  async claim<B extends BucketBase>(upload: Upload<B>, bucket: BucketClass<B>): Promise<MediaFile> {
    const options = bucketOptionsOf(bucket);
    const key = bucketKeyOf(bucket);
    const record = await this.recordOfUpload(upload);
    if (record.bucket !== key) throw UploadBucketMismatchError.create({ bucket: key });
    if (expiredAt(record.expires, this.clock.now())) throw UploadExpiredError.create();
    if (isTus(record)) return this.claimResumable(upload.id, bucket, options, record);
    const staged = `${UPLOADS}${upload.id}`;
    const object = await this.statOf(staged);
    const mediaType = options.accept.find((type) => type === object.contentType);
    if (mediaType === undefined || object.size < 1 || object.size > options.maxBytes)
      throw await this.rejected(upload.id, record, mediaType === undefined ? "media_type" : "size");
    // the whole staged file (bounded by maxBytes, checked above): its head for the content check, all of it for a
    // scanner that reads the bytes
    const bytes = await this.disk.read(staged);
    // the size again on what was read: the object can be replaced through the signed URL after its stat
    const reason =
      bytes.byteLength < 1 || bytes.byteLength > options.maxBytes
        ? "size"
        : contentMatches(bytes.subarray(0, HEAD), mediaType)
          ? null
          : "content";
    if (reason !== null) throw await this.rejected(upload.id, record, reason);
    await this.gate(upload.id, staged, record, async () => bytes);
    // the bytes that were checked and scanned are the bytes placed: a second PUT through the still-valid signed URL
    // while the scan ran never reaches the bucket path, as a move of the staged object would let it
    const path = filePathOf(bucket, upload.id, mediaType);
    await this.disk.write(path, bytes, {
      contentType: mediaType,
      ...(record.retainUntil === undefined ? {} : { retainUntil: new Date(record.retainUntil) }),
    });
    await this.discard(upload.id, record, true);
    return {
      id: upload.id,
      bucket: key,
      path,
      url: this.disk.url(path),
      mediaType,
      size: bytes.byteLength,
      scan: ScanVerdict.Clean,
    };
  }

  /**
   * Stores `bytes` the server made (a rendered PDF, a generated image) as a new file of `bucket`, under the rules a claim
   * applies: the bucket's media types, its size limit, bytes that are the declared type, and a clean malware scan. The
   * bytes wait under `uploads/<id>` while the scanner looks at them, and reach the bucket's path only when clean. With
   * `retainUntil` the file is kept unchangeable until then (the disk's retention: Object Lock on `s3`).
   *
   * @throws UploadRejectedError when the bucket does not accept `mediaType`, the size is zero or above `maxBytes`, the
   *         bytes are not that media type, or the scanner found a threat (`malware`) or could not scan them
   *         (`unscannable`); nothing is kept.
   * @throws ScanPendingError when the scanner has not decided yet (GuardDuty): the bytes stay staged as an upload into
   *         `bucket`, with the retention, and `claim({ id: error.upload }, bucket)` finishes the store later.
   * @throws Error when the scanner cannot be reached; nothing is kept.
   * @throws TypeError when `bucket` does not extend `Bucket({...})`.
   * @throws RetentionUnsupportedError when `retainUntil` is given and the disk cannot retain a file.
   */
  async store<B extends BucketBase>(
    bucket: BucketClass<B>,
    bytes: Uint8Array,
    mediaType: MediaType,
    retention: Pick<WriteOptions, "retainUntil"> = {},
  ): Promise<MediaFile> {
    const options = bucketOptionsOf(bucket);
    const key = bucketKeyOf(bucket);
    if (!options.accept.includes(mediaType))
      throw UploadRejectedError.create({ bucket: key, reason: "media_type" });
    if (bytes.byteLength < 1 || bytes.byteLength > options.maxBytes)
      throw UploadRejectedError.create({ bucket: key, reason: "size" });
    if (!contentMatches(bytes.subarray(0, HEAD), mediaType))
      throw UploadRejectedError.create({ bucket: key, reason: "content" });
    const id = mintUploadId();
    const staged = `${UPLOADS}${id}`;
    await this.disk.write(staged, bytes, { contentType: mediaType });
    let verdict: ScanVerdict;
    try {
      verdict = await this.verdictOf(staged, async () => bytes);
    } catch (error) {
      await this.disk.delete(staged);
      throw error;
    }
    if (verdict === ScanVerdict.Pending) {
      await this.writeRecord(id, {
        bucket: key,
        expires: this.expiryIn(this.config.uploadExpiresIn).toISOString(),
        ...(retention.retainUntil === undefined
          ? {}
          : { retainUntil: retention.retainUntil.toISOString() }),
      });
      throw ScanPendingError.create({ upload: id });
    }
    if (verdict !== ScanVerdict.Clean) {
      await this.disk.delete(staged);
      throw UploadRejectedError.create({ bucket: key, reason: BLOCKED[verdict] });
    }
    const path = filePathOf(bucket, id, mediaType);
    await this.disk.write(path, bytes, {
      contentType: mediaType,
      ...(retention.retainUntil === undefined ? {} : { retainUntil: retention.retainUntil }),
    });
    await this.disk.delete(staged);
    return {
      id,
      bucket: key,
      path,
      url: this.disk.url(path),
      mediaType,
      size: bytes.byteLength,
      scan: ScanVerdict.Clean,
    };
  }

  /**
   * A URL that reads `file` until `expiresIn` has passed; the way to show a file of a private bucket. Only a clean file
   * is linked: a record without a `clean` verdict (one made before the scan gate) is scanned first.
   *
   * @throws ScanPendingError when the scanner has not decided yet; link it again later.
   * @throws FileBlockedError when the scanner found a threat (`malware`) or could not scan the file (`unscannable`).
   * @throws Error when the scanner cannot be reached.
   */
  async temporaryUrl(
    file: Pick<MediaFile, "id" | "path"> & { readonly scan?: ScanVerdict },
    expiresIn: Duration,
  ): Promise<string> {
    if (file.scan !== ScanVerdict.Clean) {
      const verdict = await this.verdictOf(file.path, () => this.disk.read(file.path));
      if (verdict === ScanVerdict.Pending) throw ScanPendingError.create({ upload: file.id });
      if (verdict !== ScanVerdict.Clean)
        throw FileBlockedError.create({ reason: BLOCKED[verdict] });
    }
    return this.disk.temporaryUrl(file.path, expiresIn);
  }

  /**
   * A URL that reads the file at `path` of `bucket` until `expiresIn` has passed, for a caller that kept only the stored
   * path (an archive's) and no `MediaFile`.
   *
   * @throws TypeError when `path` is not a file of `bucket` (outside `<visibility>/<bucket>/`, or with a `..` segment),
   *         so a stored path can never sign another bucket's file.
   * @example
   * await media.temporaryUrlOf(InvoicesBucket, archive.path, Duration.minutes(5));
   */
  temporaryUrlOf(bucket: BucketClass, path: string, expiresIn: Duration): Promise<string> {
    const { visibility } = bucketOptionsOf(bucket);
    const prefix = `${visibility}/${bucketKeyOf(bucket).replaceAll(".", "/")}/`;
    if (!path.startsWith(prefix) || path.length === prefix.length || path.split("/").includes(".."))
      throw new TypeError(
        `${path} is not a file of the ${bucketKeyOf(bucket)} bucket (${prefix}…)`,
      );
    return this.disk.temporaryUrl(path, expiresIn);
  }

  /**
   * The tus half of `claim`, after the record, the bucket and the expiry were checked: the file under the key the
   * admission recorded (never `uploads/<id>`, which no tus upload writes), the recorded media type and size, the
   * content check on the first bytes, the scan gate, then the disk's own move, so a multi-gigabyte upload is not
   * copied through the service. The key is fresh per admission, so the one tus upload that holds it is the only writer
   * of the file. The file is stat'ed again after the scan: a change of size or last write means the bytes scanned may
   * not be the bytes moved, so nothing moves and the claim is pending (the next one scans the file anew).
   *
   * @throws UploadIncompleteError when the tus server never started it, or its file is not (all) there yet.
   */
  private async claimResumable<B extends BucketBase>(
    id: Upload<B>["id"],
    bucket: BucketClass<B>,
    options: BucketOptions,
    record: TusRecord,
  ): Promise<MediaFile> {
    const key = record.bucket;
    // never admitted: the tus server stored nothing for it
    if (record.key === null) throw UploadIncompleteError.create();
    const staged = `${UPLOADS}${record.key}`;
    const object = await this.statOf(staged);
    // A tus server writing to a local directory grows the file in place: short of the admitted size, it is still
    // arriving, so it is kept and the claim refused as incomplete (an object store shows it only once complete).
    if (object.size < record.size) throw UploadIncompleteError.create();
    // A tus upload's type is the one checked at creation: a tus server writing to a local disk records none.
    const mediaType = options.accept.find((type) => type === record.mediaType);
    const sized =
      object.size >= 1 && object.size <= options.maxBytes && object.size === record.size;
    if (mediaType === undefined || !sized)
      throw await this.rejected(id, record, mediaType === undefined ? "media_type" : "size");
    if (!contentMatches(await headOf(this.disk, staged), mediaType))
      throw await this.rejected(id, record, "content");
    // the size, so a scanner judges the file where it waits without reading it whole (guard_duty by its tag, clamav by
    // its limit); only a scanner that must send the bytes (clamav within its limit) reads them
    await this.gate(id, staged, record, () => this.disk.read(staged), object.size);
    // the file moved must be the file scanned: one tus upload at most holds this key (fresh per admission), tusd
    // refuses bytes to a finished upload and no URL is signed for a tus key; this second stat refuses to move anything
    // that changed anyway
    if (!sameWrite(object, await this.statOf(staged)))
      throw ScanPendingError.create({ upload: id });
    const path = filePathOf(bucket, id, mediaType);
    try {
      await this.disk.move(staged, path);
    } catch (error) {
      // a concurrent claim of the same upload moved it first: this one finds nothing waiting, as a second claim does
      if (error instanceof FileNotFoundError) throw UploadIncompleteError.create();
      throw error;
    }
    await this.discard(id, record, false);
    return {
      id,
      bucket: key,
      path,
      url: this.disk.url(path),
      mediaType,
      size: object.size,
      scan: ScanVerdict.Clean,
    };
  }

  /**
   * The scan gate of a staged upload: returns only on a `clean` verdict. `infected` and `failed` delete the file, its
   * record and (tus) tusd's `.info` and refuse, so the upload can be neither claimed nor resumed; `pending` keeps
   * everything and raises the retryable `ScanPendingError`; a scanner that cannot be reached throws and keeps it.
   *
   * @param id - the upload id (its record is `uploads/<id>.json`).
   * @param staged - where the scanned file waits: `uploads/<id>`, or a tus upload's `uploads/<key>`.
   * @param size - a tus upload's size from the claim's stat (the claim holds no bytes and moves the file as stored);
   *               omitted for a signed `PUT` upload, whose scanner pins its verdict to the bytes the claim read.
   * @throws ScanPendingError when the scanner has not decided yet.
   * @throws UploadRejectedError when the scanner found a threat (`malware`) or could not scan it (`unscannable`).
   */
  private async gate(
    id: string,
    staged: string,
    record: UploadRecord,
    read: () => Promise<Uint8Array>,
    size?: number,
  ): Promise<void> {
    const verdict = await this.verdictOf(staged, read, size);
    if (verdict === ScanVerdict.Clean) return;
    if (verdict === ScanVerdict.Pending) throw ScanPendingError.create({ upload: id });
    throw await this.rejected(id, record, BLOCKED[verdict]);
  }

  /**
   * The refusal of the staged upload `id` for `reason`, made only after its file, its record and (tus) tusd's `.info`
   * are deleted, so a refused upload can be neither claimed again nor resumed. Every claim refusal goes through it.
   *
   * @param record - the upload's record; its bucket key is the one the refusal names.
   */
  private async rejected(
    id: string,
    record: UploadRecord,
    reason: UploadRejectedError["reason"],
  ): Promise<UploadRejectedError> {
    await this.discard(id, record, true);
    return UploadRejectedError.create({ bucket: record.bucket, reason });
  }

  /**
   * The stat of the staged file at `staged`.
   *
   * @throws UploadIncompleteError when nothing is stored there (never uploaded, or not finished on an object store).
   */
  private async statOf(staged: string): Promise<FileStat> {
    try {
      return await this.disk.stat(staged);
    } catch (error) {
      if (error instanceof FileNotFoundError) throw UploadIncompleteError.create();
      throw error;
    }
  }

  /**
   * The record of the tus upload `id` and where it is kept, for the tus server's hooks.
   *
   * @throws UploadIncompleteError when `id` is not an upload id, or no tus upload waits under it (never created, a
   *         signed `PUT` upload, or already claimed).
   */
  private async tusRecordOf(id: string): Promise<TusRecord> {
    const record = await this.recordOfUpload({ id });
    if (!isTus(record)) throw UploadIncompleteError.create();
    return record;
  }

  /**
   * The record of the upload the token `upload` names (`uploads/<id>.json`). The token is parsed first, so a value that
   * is not one (wrong shape, not an upload id) never reaches the disk.
   *
   * @throws UploadIncompleteError when `upload` is not an upload token, or no readable record waits under its id
   *         (never created, already claimed, or damaged).
   */
  private async recordOfUpload(upload: unknown): Promise<UploadRecord> {
    const token = Upload.schema.safeParse(upload);
    if (!token.success) throw UploadIncompleteError.create();
    const record = await recordOf(this.disk, `${UPLOADS}${token.data.id}.json`);
    if (record === null) throw UploadIncompleteError.create();
    return record;
  }

  /**
   * Writes `record` beside the upload `id`, as `uploads/<id>.json`: the only place a record is written, so every kind
   * of upload (signed `PUT`, tus, a pending `store`) keeps the same file and JSON form `recordOf` reads back.
   */
  private async writeRecord(id: string, record: UploadRecord): Promise<void> {
    await this.disk.write(`${UPLOADS}${id}.json`, JSON.stringify(record), {
      contentType: "application/json",
    });
  }

  /** The moment `lifetime` after `from` (now by default), as an upload's expiry. */
  private expiryIn(lifetime: Duration, from: Date = this.clock.now()): Date {
    return new Date(from.getTime() + Duration.toMilliseconds(lifetime));
  }

  /** The key of `bucket` when it takes a file of `request`'s media type and size. */
  private admissibleKey(
    bucket: BucketClass,
    request: { readonly mediaType: MediaType; readonly size: number },
  ): string {
    const options = bucketOptionsOf(bucket);
    const key = bucketKeyOf(bucket);
    if (!options.accept.includes(request.mediaType))
      throw UploadRejectedError.create({ bucket: key, reason: "media_type" });
    if (!Number.isInteger(request.size) || request.size < 1 || request.size > options.maxBytes)
      throw UploadRejectedError.create({ bucket: key, reason: "size" });
    return key;
  }

  /**
   * Deletes what the upload `id` left under `uploads/`: its file when `withFile` (`uploads/<id>`, or for a tus upload
   * `uploads/<key>`), its record `uploads/<id>.json` and, for a started tus upload, the tus server's
   * `uploads/<key>.info`, so tusd no longer knows it and it can be neither resumed nor rewritten.
   */
  private async discard(id: string, record: UploadRecord, withFile: boolean): Promise<void> {
    const stored = isTus(record) ? record.key : id;
    if (withFile && stored !== null) await this.disk.delete(`${UPLOADS}${stored}`);
    await this.disk.delete(`${UPLOADS}${id}.json`);
    if (isTus(record) && record.key !== null)
      await this.disk.delete(`${UPLOADS}${record.key}.info`);
  }

  /**
   * The scanner's verdict on the object at `path`, whose bytes `read` gives; with `size` (a tus upload's claim only),
   * the scanner may judge the object as stored without reading it. No size is passed at all when there is none, so a
   * scanner sees exactly the two arguments a signed `PUT` upload's claim, `store` and `temporaryUrl` always gave.
   */
  private async verdictOf(
    path: string,
    read: () => Promise<Uint8Array>,
    size?: number,
  ): Promise<ScanVerdict> {
    const result =
      size === undefined
        ? await this.scanner.scan(path, read)
        : await this.scanner.scan(path, read, size);
    return result.verdict;
  }
}
