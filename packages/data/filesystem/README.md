# @stackra/filesystem

Stackra server disks: the `FileSystem` port, its memory, local, S3/R2, Google Cloud Storage and Encore bucket
drivers, the Electron
main-process driver, the Expo phone driver, and `FilesystemConfig`, which picks the driver.

**Tier:** `tier:lib` (`packages/data/filesystem`). Entries `.`, `./contracts`, `./node`, `./desktop` and `./native`. Depends on
`@stackra/contracts`, `@stackra/container`, `@stackra/validation`, `@stackra/config`, zod, the AWS SDK S3 client and
`@google-cloud/storage`;
`electron` is an optional peer of `./desktop`, `expo-file-system` (MIT) of `./native`.

## What is here

| Entry         | Symbol                                  | Use                                                                                                        |
| ------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `./contracts` | `FileSystem`                            | the port: `exists`, `read`, `write`, `delete`, `list`, `stat`, `url`, `temporaryUrl`, `move`, `signUpload` |
| `./contracts` | `EncoreBucket`                          | the slice of an Encore bucket the `encore_bucket` disk drives                                              |
| `./contracts` | `FileStat`, `WriteOptions`              | types: `{ path, size, lastModified, contentType }`, `{ contentType? }`                                     |
| `./contracts` | `SignedUpload`, `UploadRequest`         | types: `{ url, method: "PUT", headers }`, `{ contentType, expiresIn }`                                     |
| `.`           | `FilesystemConfig`, `FilesystemConfig$` | key `filesystem`: `disk`, `root`, `url`, `s3`, `gcs`                                                       |
| `.`           | `FilesystemOptions`                     | the shape of the configuration, for restating a field type in an override                                  |
| `.`           | `MemoryFileSystemDriver`                | `disk: memory`: a `Map`, for tests and as the safe default; `receive` plays a signed `PUT`                 |
| `.`           | `FileNotFoundError`                     | the `NotFound` refusal `read` and `stat` throw when nothing is stored under a key                          |
| `./node`      | `LocalFileSystemDriver`                 | `disk: local`: a folder (`root`), atomic writes                                                            |
| `./node`      | `S3FileSystemDriver`                    | `disk: s3`: AWS S3, Cloudflare R2 or MinIO; presigned temporary URLs                                       |
| `./node`      | `GcsFileSystemDriver`                   | `disk: gcs`: Google Cloud Storage (in-country GCP, ADR 0354); V4 signed URLs                               |
| `./node`      | `EncoreBucketFileSystemDriver`          | `disk: encore_bucket`: the bucket the generated Encore app binds                                           |
| `./node`      | `ProvidedEncoreBucketDriver`            | the `EncoreBucket` driver: the generated app's bucket named by `encore.bucket` (STA-2935)                  |
| `./node`      | `provideEncoreBuckets`                  | what the generated `stackra-encore/<member>/buckets.ts` calls with its buckets, by bucket key              |
| `./desktop`   | `ElectronFileSystemDriver`              | `disk: electron`: the desktop app's files under `userData/<root>`                                          |
| `./native`    | `ExpoFileSystemDriver`                  | `disk: expo`: the phone app's files under `<documents>/<root>`, written through a cache file               |

## Using a disk

Inject the port; never a driver:

```ts
constructor(files: FileSystem) { ... }

await this.files.write("exports/orders.csv", csv, { contentType: "text/csv" });
const link = await this.files.temporaryUrl("exports/orders.csv", Duration.minutes(10));
```

A key is relative and `/`-separated (`invoices/2026/inv_01.pdf`). A leading `/`, empty and `.` segments are dropped; a
`..` segment, a backslash or a NUL is a `RangeError`, so no key reaches outside the disk. `list(prefix)` matches keys by
prefix at any depth: `images/` is a folder, `images` also matches `images-2026/`.

A large file is written as a stream: `writeStream(key, source, options)` takes a web `ReadableStream` of bytes or any
async iterable of byte or string chunks. The `s3` disk (S3, R2, MinIO) uploads it in 8 MiB multipart parts, holding one
part in memory, and aborts the upload when the stream fails; every other disk reads the stream whole and calls `write`.
Either way nothing is stored under the key unless the whole stream was (ADR 0413).

```ts
async function* csvRows(orders: AsyncIterable<Order>) {
  yield "id,total\n";
  for await (const order of orders) yield `${order.id},${order.totalMinor}\n`;
}
await this.files.writeStream("exports/orders.csv", csvRows(orders), { contentType: "text/csv" });
```

A large file is read as a stream too: `readStream(key)` resolves to a web `ReadableStream` of bytes once the file is
found, so a missing file is a `FileNotFoundError` from the call, never from inside the stream. The `local`, `electron`,
`s3` and `gcs` disks stream from the store; `memory` and `encore_bucket` read the file whole and serve it as one chunk.

```ts
const body = await this.files.readStream("imports/orders.csv");
for await (const text of body.pipeThrough(new TextDecoderStream())) parser.push(text);
```

| Driver          | `url()`                                               | `temporaryUrl()`                     | `signUpload()`                           | `move()`            | `stat().contentType` | `stat().lastModified` |
| --------------- | ----------------------------------------------------- | ------------------------------------ | ---------------------------------------- | ------------------- | -------------------- | --------------------- |
| `memory`        | `filesystem.url` (else `https://files.invalid`) + key | the URL with an unsigned `expires`   | a signature `receive` checks             | map move            | kept                 | the `Clock`'s now     |
| `local`         | `filesystem.url` + key                                | refuses: nothing checks a signature  | refuses (`TypeError`)                    | rename              | `null`               | file time             |
| `s3`            | `filesystem.url` + key                                | SigV4 presigned GET (at most 7 days) | SigV4 presigned PUT, content type signed | copy and delete     | kept                 | object time           |
| `gcs`           | `filesystem.url` + key                                | V4 signed GET (at most 7 days)       | V4 signed PUT, content type signed       | the store's move    | kept                 | object update time    |
| `encore_bucket` | the bucket's public URL                               | Encore signed download URL           | Encore signed upload URL, nothing signed | read, write, delete | kept                 | `null`                |
| `electron`      | `file:` URL                                           | the same `file:` URL                 | refuses (`TypeError`)                    | read, write, delete | `null`               | file time             |
| `expo`          | `file:` URI                                           | the same `file:` URI                 | refuses (`TypeError`)                    | read, write, delete | `null`               | file time             |

### Direct uploads and moves

`signUpload(key, { contentType, expiresIn })` returns `{ url, method: "PUT", headers }`: the client puts the whole file
to `url` with exactly those headers, so the bytes never pass through a service (ADR 0222 decision 2). The size is never
signed (a browser sets Content-Length), and an Encore bucket signs no header, so the caller checks `stat(key)` after the
upload. `move(from, to)` keeps the media type; the default reads, writes and deletes, and the memory, local, s3 and gcs
disks use the store's own move. On `s3` a move asks the object's size first: up to 5 GiB it is one `CopyObject`; above
(S3's limit for one copy), a multipart copy of 512 MiB ranges (`UploadPartCopy`, larger ranges past 10,000 parts) that
keeps the content type, cache, disposition, encoding and language headers and the user metadata, copies only while the
source keeps its ETag, and is aborted on any failure with the source kept. `@stackra/media` runs its signed uploads and claims through these two members on any
disk (ADR 0465; the old `MediaDisk` port and its S3 driver were folded in here, stackra-226). The bucket of the s3 and
gcs disks needs a CORS rule that allows `content-type` on `PUT`.

## Choosing the disk

Runway sets `config.filesystem.disk` per environment, typed `DriverName<FileSystem>`. `memory` is the default, so a
target that wires no other disk (a test, a phone build without `expo-file-system`) falls back to memory; an Expo app
sets `disk: expo` to keep files on the device:

```yaml
config:
  filesystem:
    disk: s3
    url: https://cdn.acme.test/files
    s3:
      bucket: acme-files
      region: auto
      endpoint: https://<account>.r2.cloudflarestorage.com
      timeout: PT60S # how long one S3 request may sit without data; default 60 s, at most five minutes
```

`s3.timeout` bounds both clients of the S3 driver (and the `guard_duty` scanner of `@stackra/media`) through
`awsClientOptions` of `@stackra/transport` (ADR 0260, amendment 2026-12-09), with a 3 s connection timeout and two
attempts. It is above the 10 s of an ordinary call because a server-side copy of a large range is quiet for a while before
S3 answers.

No credential is configuration. The S3 driver uses the AWS SDK's default chain (`AWS_ACCESS_KEY_ID` and
`AWS_SECRET_ACCESS_KEY`, which runway syncs from SOPS, or an instance role). The GCS driver reads Application
Default Credentials (workload identity on GCP) and takes only `gcs.bucket` and an optional `gcs.projectId`. The Encore driver imports no
`encore.dev`: the generated Encore app declares the bucket and binds `EncoreBucket`.

## Overriding

```ts
import type { DriverName } from "@stackra/container";
import { FilesystemConfig as BaseFilesystemConfig } from "@stackra/filesystem";
import type { FileSystem } from "@stackra/filesystem/contracts";

export class FilesystemConfig extends BaseFilesystemConfig {
  override disk: DriverName<FileSystem> = "s3";
  override s3 = { ...new BaseFilesystemConfig().s3, bucket: "acme-files" };
}
```

A nested object is replaced whole, so an override spreads a base instance's value (tsc refuses `this.<field>` in
the field's own initializer).

## Health check

`FilesystemHealthIndicatorDriver` (`.`) is this package's `HealthIndicator` driver, named `filesystem`: it asks the disk whether `health.path` exists (a missing path is an answer). Bind it and
`@stackra/app`'s `/readyz` runs it with the other bound indicators. `health` in this package's config tunes it:

| Field      | Default   | Meaning                                                                   |
| ---------- | --------- | ------------------------------------------------------------------------- |
| `timeout`  | `PT2S`    | How long the probe may take before it counts as failed.                   |
| `critical` | `true`    | A failed probe is `down` and fails `/readyz`; `false` reports `degraded`. |
| `path`     | `.health` | The path the probe asks about; it need not exist.                         |

A failed probe never throws; its detail names the error type only.

## Not here

- Named disks (`Named<FileSystem, "public">` with per-disk settings): one disk per member for now.
- Tenant file records, uploads, scanning and the `t/<tenantId>/<fileId>/<version>` layout: the files service and
  `@stackra/media` (ADR 0222).
- Module assets (`<module>::<path>`): `@stackra/assets`, which reads through this port (ADR 0234).

## On Cloudflare Workers (ADR 0542)

`@stackra/filesystem/worker` adds the `r2` disk. `R2FileSystemDriver` reads and writes the R2 bucket bound as
`filesystem.r2.binding` (`FILES` by default). The engine target keeps `s3`, which already reaches R2 by endpoint.

```yaml
# runway.yaml, a Workers environment
config:
  filesystem:
    disk: r2
    url: https://files.example.com # the bucket's public domain, for url()
    r2: { binding: FILES, presign: s3 }
    s3: { bucket: acme-files, region: auto, endpoint: https://<account>.r2.cloudflarestorage.com }
```

How it behaves:

- **Streams both ways.** `readStream` returns the object's body stream. `writeStream` uploads in equal 8 MiB parts
  (a multipart upload), so a large export never sits in the isolate whole. A stream shorter than one part is a single
  `put`. A failed upload is aborted, so no part is left behind.
- **Moves.** `move` is a copy then a delete. A large object is streamed through a multipart upload.
- **Refusals.** A missing binding fails the boot with a `TypeError` naming it. A key with a `..` segment is a
  `RangeError`. A missing object is a `FileNotFoundError`. R2 has no per-object lock, so a write with `retainUntil` is
  refused with `RetentionUnsupportedError`.
- **Presigned URLs.** A binding cannot presign. With `filesystem.r2.presign: s3`, `temporaryUrl` and `signUpload` sign
  SigV4 URLs with WebCrypto (no AWS SDK) through the bucket's S3 API (`filesystem.s3`). An upload URL signs its content
  type. The token comes from the secret store under the names in `filesystem.r2.credentials` (`AWS_ACCESS_KEY_ID` and
  `AWS_SECRET_ACCESS_KEY` by default, the same names the `s3` disk reads). With `presign: none` both calls are refused
  with an error that names the setting.

`runFileSystemConformance` (`./testing`) is the shared suite every disk passes: `fs.write-read`, `fs.exists-delete`,
`fs.stat`, `fs.content-type`, `fs.list`, `fs.move` and `fs.stream-large` (10 MiB). The memory and `r2` disks pass
every case, and the local disk passes all but `fs.content-type` (it stores no media type). The `s3` disk runs the suite
in the integration tier when `STACKRA_TEST_S3_ENDPOINT` and `STACKRA_TEST_S3_BUCKET` name a store.
