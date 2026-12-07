# AGENTS — @stackra/media

<!--
Stackra file contract:
Purpose: the agent rules of @stackra/media: where code goes, the package rules (the `Upload` wire schema gen relies on
         included), the rules that fail the build and PII.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0222; ADR 0294; ADR 0305; STA-1218; ADR 0234; R3-SO-13; ADR 0173; COM-73; STA-789.
-->

The `Bucket` kind, signed direct uploads and resumable tus uploads and their claim, the media store and uploader ports with their drivers, and
the React hooks. Member at `packages/data/media` (`tier:lib`), in the programming model v3.1 shape (ADR 0294, 0305).
Entries `.`, `./contracts`, `./node`, `./react`, `./testing`.

## Where code goes

| You are writing…                   | It goes in…                                    |
| ---------------------------------- | ---------------------------------------------- |
| The store port or a type it speaks | `src/contracts/{ports,types}/`                 |
| The configuration                  | `src/config/media.config.ts`                   |
| An isomorphic driver               | `src/core/drivers/<name>.driver.ts`            |
| A server-only driver               | `src/node/drivers/<name>.driver.ts`            |
| An action, its input or output     | `src/node/{actions,schemas}/`                  |
| A raw endpoint (the tus hook)      | `src/node/raw/<name>.controller.ts`            |
| `MediaLibrary`                     | `src/core/services/`                           |
| A pure helper                      | `src/core/functions/`                          |
| React code                         | `src/react/<hook>/`                            |
| A test helper                      | `src/testing/`                                 |
| A test                             | `__tests__/<name>.<kind>.test.ts(x)` beside it |

## This package

- The bytes never pass through a service (ADR 0222 decision 2). Never add an endpoint that takes a file body. A tus
  upload's bytes go to tusd, never to `TusHookController`: the controller answers tusd's hook calls only.
- A tus upload starts only through `admitResumableUpload` (tusd's `pre-create` hook): once, with exactly the size
  recorded at creation, no deferred length, no concatenation. The hook answer replaces tusd's metadata whole from the
  server's record (`upload`, `filetype`); never pass a client's metadata, id or type through to tusd.
- The tus hook password is the `@Secret` `MEDIA_TUS_HOOK_SECRET` (`tusHookSecret`), compared as digests in constant
  time; an empty one refuses every hook call. Never accept a hook call without it.
- A tus upload lives `resumableUploadExpiresIn`, never the signed-URL lifetime `uploadExpiresIn`, and tusd's
  `post-finish` (`finishResumableUpload`) only ever lengthens its expiry, to `uploadExpiresIn` after the last byte.
- A tus upload reaches a served path only through `claim`, and so only through the scan gate: never place, move,
  link or sign a tus upload from a tus hook (`admitResumableUpload`, `finishResumableUpload`). Its claim reads 64
  bytes from `readStream` for the type check, hands the scanner the size it stat'ed (`FileScanner.scan`'s `size`, so
  `guard_duty` never reads the bytes and `clamav` refuses one above its limit before reading; never drop it, and never
  pass a size for a signed `PUT` upload, whose verdict must stay pinned to the bytes read), stats the file again after the
  scan and moves it with the disk's own `move` only when it is unchanged (else `ScanPendingError`); an infected or
  unscannable tus upload is deleted with its record and tusd's `.info`, so it can be neither claimed nor resumed.
  Never sign a URL for a tus upload's key, and run tusd with `-disable-download`: the gate relies on one tusd upload
  being the only writer of `uploads/<key>`, refusing bytes once the upload is finished. Each admission mints a fresh
  key (`<id>.<random>`) and records it, because the `started` check is not atomic: never store a tus upload under its
  upload id or any key a client can name, and never let a claim read anything but the recorded key.
- A signed `PUT` upload's claim writes the very bytes it checked and scanned (the signed URL stays valid, so a move
  could place bytes put after the scan). Never turn it into a move.
- Media stores on the one `FileSystem` disk of `@stackra/filesystem` (`signUpload`, `move`, `stat`, `read`); there is
  no media disk port any more (ADR 0465, stackra-226). Never add a storage port or driver here: extend `FileSystem`.
- A token carries the upload id only. The bucket key and expiry are written by the server beside the upload
  (`uploads/<id>.json`) and read back at claim; the media type is signed where the disk can and always checked against
  the bucket at claim. Never trust a bucket, type or size the client sends at claim time.
- Every stored path is built by the server from a registered key, a checked id and an enum media type. Never put
  client text into a path.
- `claim` refuses before it moves, and deletes a file its bucket does not take with its record. A second claim must
  find no record.
- Stored paths start with the visibility (`public/`, `private/`); the CDN serves `public/` only.
- No tenant vocabulary (R-59): isolation is the signed token and the unguessable id.
- `Upload.schema` is the wire schema gen writes for every `Upload<Bucket>` field (gen's `upload` kind, STA-1218), and
  gen's JSON Schema mirrors it (`{ id: "upl_…" }`). Change the token's wire form only together with gen's
  `jsonSchemaOf`.
- The scan gate (ADR 0222, STA-669): `MediaLibrary` places a file at a served path (`public/`, `private/`) only after
  `FileScanner` called it `clean` while it waited under `uploads/`, and `temporaryUrl` links only a `clean` record
  (scanning one without a verdict first). Never add a path that places, links or returns a URL of a file before that,
  and never return a threat name in a refusal. `pending` keeps the upload and is retryable (`ScanPendingError`).
- `media.scanner: memory` (the default) is for `dev` and `test` only: `MEDIA_CONFIG_SCHEMA` refuses it when
  `MediaConfig.environment` is deployed (`isDeployedEnvironment` of @stackra/config). That field is mapped to
  `STACKRA_ENVIRONMENT` and read from the runtime only (STA-2844); never give it a default other than `dev`, a value
  from another source, or an environment list of this package's own.
- `guard_duty` calls a file `clean` only when the tagged object is the caller's bytes (pinned by `VersionId`, then
  compared). It requires a versioned bucket and refuses an object with no version; never fall back to an ETag pin or to
  the tag of "the latest object": the key can be written again through a still-valid signed URL while a claim runs
  (STA-669).
- Gen binds `MediaLibrary` with `FileSystem`, `MediaConfig`, `Clock` and `FileScanner` (its `PLATFORM_BINDINGS` row,
  ADR 0465). Its `Uploader` and `FileScanner` candidates come from this package's manifest (STA-1297) and
  `FileSystem`'s from `@stackra/filesystem`'s: `memory` for each, so `.useDrivers("memory")` binds it. A host that injects `MediaLibrary`
  declares `@stackra/filesystem` too (gen refuses otherwise, `generated_dependency_missing`).
- No memory candidate (STA-1297 sweep): nothing here injects `ImageTransformer`, `TextExtractor` or
  `ContentCredentials`. `./node` ships `sharp` (`ImageTransformer`), `document` (`TextExtractor`, DOCX and PDF),
  `paddle_ocr` (`TextExtractor`, OCR with Arabic) and `c2pa` (`ContentCredentials`). The host binds the driver it wants.
- `paddle_ocr` and `c2pa` are certification pending (owner D3): built from public docs, tested on written fixtures.
  Never claim them certified; re-record the fixtures against the live service and a signed image first.
- The C2PA certificate and key are `@Secret` fields only (`MEDIA_C2PA_SIGNING_CERTIFICATE`, `MEDIA_C2PA_SIGNING_KEY`).
  Never sign with a bundled or test certificate in a driver; an empty secret is a refusal.
- Only a `trusted` `ContentCredentialReading` is genuine (STA-2791, CTO decision of 2026-11-25). Never label an
  `unverified` credential verified or count it as proof, and never read claims from an `invalid` one. `trusted` needs
  c2pa-rs's `Trusted` state and its `signingCredential.trusted` code; the anchors are the pinned C2PA trust list and our
  own signing certificates only. Never fetch the trust list at run time, never add a per-tenant anchor, and keep the
  read fail-closed (no usable anchor means nothing is trusted; expired anchors are dropped). The list changes only by a
  pull request that copies the upstream file and updates `C2PA_TRUST_LIST_PIN`.
- `FileSystem.read` of a media path is for server-side processing only (scan, transform, extract). Never return its bytes from an
  action: clients read through `url` or `temporaryUrl`.
- Processing runs in process: `sharp`, `document` and `c2pa` call no provider (a `c2pa` time-stamp authority gets a
  hash only), so the bytes stay in the service's region (R3-SO-13). `paddle_ocr` sends bytes to `media.ocr.endpoint`
  only, which runway sets to the service in the same region. Any new remote driver must say where its bytes go.
- Engine refusals are `RangeError`s naming the engine's reason, never the file's content.
- `./contracts` imports no other entry; `src/*/index.ts` are stand-in barrels until gen writes them (STA-339).

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.

## PII

| Data                  | Where                  | Handling                                                                        |
| --------------------- | ---------------------- | ------------------------------------------------------------------------------- |
| Uploaded files        | the `FileSystem` disk  | Read only by `FileSystem.read` for processing; never logged or put in an error. |
| Scans sent to OCR     | the in-region service  | Only to `media.ocr.endpoint`; the service keeps nothing.                        |
| C2PA signing key      | the secret store       | A `@Secret` field; never logged, never in an error.                             |
| C2PA trusted signers  | `media.c2pa` config    | Public certificates only (`trustedSigners`), never a key.                       |
| Signed upload URLs    | `upload.create` output | A short-lived credential for one object; returned to the caller only.           |
| tus hook password     | the secret store       | A `@Secret` field; never logged or put in an error. tusd prints its hook URL with it once at start-up: keep tusd's output out of shared logs. |
| tus upload metadata   | tusd's `.info` file    | The upload id and media type only (the hook replaces the client's); deleted at claim. |
| Upload and bucket ids | refusal details, paths | Ids only.                                                                       |
