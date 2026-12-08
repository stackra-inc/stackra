# @stackra/media

## 0.36.1

### Patch Changes

- @stackra/actions@0.36.1
  - @stackra/filesystem@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/iam@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [e786245]
- Updated dependencies [cb6eb77]
- Updated dependencies [b9a59f8]
  - @stackra/iam@0.36.0
  - @stackra/config@0.36.0
  - @stackra/actions@0.36.0
  - @stackra/filesystem@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- b47df0b: The `c2pa` content-credentials driver no longer presents an untrusted signer's credential as verified (STA-2791, CTO decision of 2026-11-25). `ContentCredentials.read` now answers `null` for an image with no manifest, or a `ContentCredentialReading`: `{ trust: "trusted", credential }` only when c2pa-rs validates the manifest and its signer chains to an allowed anchor, `{ trust: "unverified", credential }` when the manifest validates but the signer is on no trust list (a self-made or unknown CA, which the driver returned as a plain credential before), and `{ trust: "invalid" }` when it does not validate (an image changed after signing, which was `null` before). New `ContentCredentialTrust` enum and `ContentCredentialReading` type in `@stackra/media/contracts`.
  
  The anchors are the official C2PA trust list, pinned in the package from `c2pa-org/conformance-public` (commit `c68494b5`, SHA-256 checked by a test) and never fetched at run time, plus our own signing certificates: the configured signing certificate and the new `media.c2pa.trustedSigners` (public PEM certificates kept after a rotation; default empty). The read fails closed: expired anchors and signers are dropped, and with no usable anchor nothing is `trusted`. It also no longer fetches a remote manifest or an OCSP answer while reading.
  
  Breaking for callers of `ContentCredentials.read` (it returned `ContentCredential | null`): read `reading.credential` after checking `reading.trust`, and show a credential as genuine only when `trust` is `trusted`. Breaking for anyone implementing the port: `read` returns `Promise<ContentCredentialReading | null>`.
- 22c9a21: `MediaLibrary` now enforces the ADR 0222 scan gate: an unscanned file is never served. `claim` and `store` place a
  file at its bucket path only after the `FileScanner` that `media.scanner` picks called it clean while it waited under
  `uploads/`. An infected file is deleted and refused (`UploadRejectedError` reason `malware`), as is one the scanner
  cannot scan (`unscannable`). A pending verdict (GuardDuty before it has tagged the object) keeps the file unplaced and
  raises the retryable `ScanPendingError`, so the same claim succeeds later; a `store` that waits becomes an upload into
  the bucket that `claim({ id: error.upload }, bucket)` finishes, retention included. `MediaFile` gains `scan`
  (`clean` for every file the library places), and `temporaryUrl` links only a clean record: a record stored before
  this change is scanned on its first link and refused with `ScanPendingError` or the new `FileBlockedError` when it
  is not clean.
  
  The `memory` scanner (the default, which finds only the EICAR test file) is refused outside `dev` and `test`:
  `MediaConfig` gains `environment`, read from `STACKRA_ENVIRONMENT` in the runtime only through the one environment
  reader of `@stackra/config` (a runway or test value for it fails boot), and a `preview`, `staging` or `production`
  boot with `media.scanner: memory` fails with `ConfigInvalidError` on `scanner`. Set `config.media.scanner` to
  `guard_duty` or `clamav` for each deployed environment in runway before upgrading. The `guard_duty` scanner now pins
  GuardDuty's verdict to the bytes the library places: it reads the tag of the object version it heads, and a clean tag
  counts only when that version holds the caller's bytes; otherwise the verdict is `pending` and the next claim reads
  the object anew. It requires a versioned bucket: an object with no version is refused with a `TypeError` (the claim
  keeps the upload). Its role needs `s3:GetObject`, `s3:GetObjectVersion` and `s3:GetObjectVersionTagging`.
  
  Breaking for code that builds `MediaLibrary` by hand: its constructor takes the scanner as a fourth argument
  (`new MediaLibrary(disk, config, clock, new MemoryFileScannerDriver())` in a test). Gen's wiring binds it
  (`PLATFORM_BINDINGS` now lists `FileScanner`), with the memory scanner under `.useDrivers("memory")`. Record the
  returned `MediaFile` with its `scan`, and let the CDN serve `public/*` only, never `uploads/*`.

### Patch Changes

- Updated dependencies [a9ec0c3]
- Updated dependencies [a1f251b]
- Updated dependencies [18a1acf]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/actions@0.35.0
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/iam@0.35.0
  - @stackra/container@0.35.0
  - @stackra/filesystem@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- b9a0694: `MediaLibrary.temporaryUrlOf(bucket, path, expiresIn)` signs a temporary URL from a stored path of a bucket. A product that kept only an archive's path, not its `MediaFile`, can now link it without rebuilding the file (INVOICING). It signs only a file of the bucket it is given: a path outside `<visibility>/<bucket>/`, or one with a `..` segment, throws a `TypeError`.

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [a0f3ad6]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [fa7235b]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [a47d56a]
- Updated dependencies [3b2742a]
- Updated dependencies [8ca387c]
- Updated dependencies [fd33bf4]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/iam@0.34.0
  - @stackra/filesystem@0.34.0
  - @stackra/actions@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/container@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/iam@0.33.1
  - @stackra/actions@0.33.1
  - @stackra/filesystem@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [54aa1e7]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
- Updated dependencies [ad4e5bf]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/actions@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/iam@0.33.0
  - @stackra/filesystem@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/actions@0.32.0
  - @stackra/filesystem@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/iam@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [298af71]
- Updated dependencies [6473cf1]
  - @stackra/actions@0.31.0
  - @stackra/iam@0.31.0
  - @stackra/filesystem@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- bed3456: `MediaLibrary.store(bucket, bytes, mediaType)` writes bytes the server made (a rendered PDF, a generated image) as a new
  file of a bucket under the rules a claim applies: the bucket's media types, its size limit and the content check. Each
  broken rule refuses with `UploadRejectedError` (`media_type`, `size`, `content`) and writes nothing (STA-2607).
- d5ffcdd: `MediaLibrary.store(bucket, bytes, mediaType, { retainUntil })` keeps the stored file unchangeable until `retainUntil`
  through the disk's retention (`FileSystem.write`'s `retainUntil`: Object Lock in COMPLIANCE mode on `s3`); a disk that
  cannot retain refuses with `RetentionUnsupportedError` (STA-2607).
- d5a7d0a: **Breaking route change.** Every action and query route now sits under its API area. Gen prefixes each derived route with `/<area>`: the
  action's or query's `area`, else the service's own `defineService({ area })`, else `app` (`PUT
  /app/orders/:orderId/cancel`). Every manifest action entry records its `area`, so the committed manifests,
  `openapi.json` and the SDKs move to the prefixed paths.
  
  Gen also refuses, in its full pass (STA-340):
  
  - `endpoint_collision`: two calls on one method and path once parameter names are erased (`GET /app/orders/:orderId`
    and `GET /app/orders/:id`). Until now `openapi.json` silently kept only one of them.
  - `endpoint_versioned`: a `v<digits>` path segment (paths stay unversioned; API versions are dates).
  - `endpoint_area_mismatch`: an `endpoint: { method, path }` override outside its area's prefix.
  - `endpoint_method_mismatch`: a query not on `GET`, an action on `GET`, or a transition overridden away from `PUT`.
  - `job_without_system_actor`: a `job` without the `system` or `job` actor.
  - `cron_input_invalid`: a `job.cron.input` property the input schema does not have, a required one it omits, or a
    value of another JSON type.
  - `intent_phrases_missing`: `intent: true` without a non-empty `actions.<key>.intents` list in a base-language
    catalogue.
  
  The routes outside their area move under it: loyalty-kit's five overrides to `/app/loyalty/...`, the award
  verification to `GET /public/awards/verify`, `CONSENT_SNAPSHOT_PATH` to `/public/consent/snapshots`,
  `ANALYTICS_INGEST_PATH` to `/public/analytics/batches`, `DEVICE_ORDER.acknowledgedPath` to
  `/app/devices/acknowledged` and `CLIENT_RESULT_ACTION.path` to `/app/runs/:runId/client-result`. The committed
  `stackra.manifest.json` of every package with a route (access-log, collaboration, data-maintenance, devices, identity,
  media, privacy, segments, tenancy, webhooks and the packages above) records each entry's `area` and its prefixed path.
  
  The identity lock accepts this move once: an endpoint whose new route is exactly `/<its own area>` plus the locked
  path, with the same method, keeps its identity without `@Renamed`. A move to another area, a method change, or a route
  that already started with an area moving again is still refused with `identity_changed`.
  
  What a product does on its bump: run `stackra gen` and commit the regenerated `stackra.manifest.json` and
  `openapi.json` of each member. Nothing else; no `@Renamed`. Clients regenerate from the new manifests, so a caller
  pinned to an old path (none before launch) would need the prefixed one.

### Patch Changes

- Updated dependencies [418e195]
- Updated dependencies [6005425]
- Updated dependencies [0394e56]
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [8084b3a]
- Updated dependencies [a426842]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [a03990d]
  - @stackra/actions@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/iam@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/filesystem@0.30.0
  - @stackra/container@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Minor Changes

- 2d5172a: `MediaLibrary.claim` checks a stored upload's bytes against the media type it declared (JPEG, PNG, GIF, WebP and PDF
  signatures, the `ftyp` box for AVIF and MP4) and refuses a mismatch with `UploadRejectedError` reason `content`, deleting
  the file, so an SVG or any other file renamed as an image is never accepted. `contentMatches` does the check (STA-2644).

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [b4b6422]
- Updated dependencies [45afd22]
  - @stackra/actions@0.29.0
  - @stackra/container@0.29.0
  - @stackra/iam@0.29.0
  - @stackra/filesystem@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [2b6f88c]
  - @stackra/actions@0.28.0
  - @stackra/iam@0.28.0
  - @stackra/filesystem@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/iam@0.27.0
  - @stackra/actions@0.27.0
  - @stackra/filesystem@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- 9b02a7c: A host binds the actions and queries of each package module it hosts, as it does that package's services: they are
  the module's surface, so a test or a client can call one by class (`run(EnrollMemberAction, …)`) without a host class
  injecting it. A published package's manifest lists its actions and queries in `services` with their constructor
  tokens, and the host wiring binds each one with them.
- Updated dependencies [9cee75d]
  - @stackra/actions@0.26.0
  - @stackra/iam@0.26.0
  - @stackra/filesystem@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/iam@0.25.0
  - @stackra/actions@0.25.0
  - @stackra/filesystem@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [35959f6]
- Updated dependencies [f86dec4]
  - @stackra/actions@0.24.0
  - @stackra/iam@0.24.0
  - @stackra/filesystem@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [a42a80c]
  - @stackra/actions@0.23.0
  - @stackra/iam@0.23.0
  - @stackra/filesystem@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [786848c]
  - @stackra/actions@0.22.0
  - @stackra/iam@0.22.0
  - @stackra/filesystem@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/actions@0.21.0
  - @stackra/filesystem@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/iam@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [667a3b5]
- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/actions@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/iam@0.20.0
  - @stackra/filesystem@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Minor Changes

- 58a8fa5: Every write action's permission is at least L2 (STA-2096, owner decision 2026-11-04). gen refuses an action whose
  permission is L0 or L1 with `action_risk_below_write`. Raised: `collaboration.room.publish`, `media.upload.create`,
  `data_maintenance.synonym.create` and `.update`, `analytics.analytics_batch.ingest`, `consent.consent_snapshot.issue`,
  `identity.passkey.challenge`, `loyalty_kit.loyalty_account.enroll` to L2;
  `segments.segment.recompute` and `privacy.subject.export` to L2 (system); `loyalty_kit.loyalty_account.redeem` and
  `.stamp` to L3 (a points balance); `loyalty_kit.loyalty_account.expire` to L3 (system); `panel.view.share` to L2;
  `identity.passkey.verify` (it mints a session) and `identity.passkey.confirm` (it keeps a new key) to L4;
  `webhooks.webhook_delivery.send` (an external send) and `access_log.access_log_entry.purge` (it deletes for good) to L4
  (system).

### Patch Changes

- 0e0de4f: Gen refuses a misshapen call. `checkCallShape` runs once per action or query in the manifest pass and refuses a query
  whose permission is L2 or above (`query_above_l1`), a query with `preconditions` (`query_precondition`), an action with
  `cache` (`action_cache`), an L3 or L4 action a user can call with no `stepUp` (`step_up_missing`) and a client write,
  an action with an endpoint or a tool, with no written `idempotency` (`idempotency_missing`). Each refusal carries its
  fix. Write `idempotency: Idempotency.Optional` on a client write that is safe to repeat: it is the default the
  pipeline already applies, and it now also sets the tool's `idempotentHint`.
  
  The actions pipeline asks `StepUpCheck` only when the caller is a user. A service, job, system or agent call carries
  no assurance, so an action that both users and services call can declare `stepUp` and its service callers keep
  working; a user call with no `StepUpCheck` bound still fails closed (ADR 0406 as amended).
  
  `identity.operator.bootstrap`, `identity.session.end_user` and `privacy.hold.release` declare
  `stepUp: AssuranceLevel.Aal2`, so a user call to them now needs a bound `StepUpCheck`. The client writes of identity,
  privacy, access-log, loyalty-kit, data-maintenance, media and collaboration that declared no idempotency write
  `Idempotency.Optional`; their manifests gain the `idempotency` entry and `idempotentHint: true`.
- Updated dependencies [58e3066]
- Updated dependencies [58a8fa5]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
- Updated dependencies [0da5f7a]
- Updated dependencies [0921f1f]
- Updated dependencies [0e0de4f]
- Updated dependencies [0e0de4f]
  - @stackra/contracts@0.19.0
  - @stackra/actions@0.19.0
  - @stackra/iam@0.19.0
  - @stackra/config@0.19.0
  - @stackra/filesystem@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/iam@0.18.1
  - @stackra/actions@0.18.1
  - @stackra/filesystem@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/iam@0.18.0
  - @stackra/actions@0.18.0
  - @stackra/filesystem@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/iam@0.17.2
  - @stackra/actions@0.17.2
  - @stackra/filesystem@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/iam@0.17.1
  - @stackra/actions@0.17.1
  - @stackra/filesystem@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/actions@0.17.0
  - @stackra/filesystem@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/iam@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/actions@0.16.0
  - @stackra/filesystem@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/iam@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/iam@0.15.0
  - @stackra/actions@0.15.0
  - @stackra/filesystem@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/iam@0.14.4
  - @stackra/actions@0.14.4
  - @stackra/filesystem@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/actions@0.14.3
  - @stackra/filesystem@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/iam@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/actions@0.14.2
  - @stackra/filesystem@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/iam@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/actions@0.14.1
  - @stackra/filesystem@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/iam@0.14.1

## 0.14.0

### Patch Changes

- @stackra/actions@0.14.0
  - @stackra/filesystem@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/iam@0.14.0

## 0.13.0

### Patch Changes

- @stackra/actions@0.13.0
  - @stackra/filesystem@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/iam@0.13.0

## 0.12.0

### Patch Changes

- @stackra/actions@0.12.0
  - @stackra/filesystem@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/iam@0.12.0

## 0.11.1

### Patch Changes

- @stackra/actions@0.11.1
  - @stackra/filesystem@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/iam@0.11.1

## 0.11.0

### Patch Changes

- @stackra/actions@0.11.0
  - @stackra/filesystem@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/iam@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/actions@0.10.0
  - @stackra/filesystem@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0
  - @stackra/iam@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/actions@0.9.0
  - @stackra/filesystem@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/iam@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/iam@0.8.0
  - @stackra/actions@0.8.0
  - @stackra/filesystem@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/iam@0.7.1
  - @stackra/actions@0.7.1
  - @stackra/filesystem@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- Updated dependencies [1f5bf76]
  - @stackra/iam@0.7.0
  - @stackra/actions@0.7.0
  - @stackra/filesystem@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/actions@0.6.1
  - @stackra/filesystem@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/iam@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [e250d4f]
  - @stackra/iam@0.6.0
  - @stackra/actions@0.6.0
  - @stackra/filesystem@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/iam@0.5.1
  - @stackra/actions@0.5.1
  - @stackra/filesystem@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/iam@0.5.0
  - @stackra/actions@0.5.0
  - @stackra/filesystem@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [71b37fc]
- Updated dependencies [7a94bc4]
- Updated dependencies [a7eaed4]
- Updated dependencies [a8c358a]
- Updated dependencies [0b660e0]
- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
- Updated dependencies [bb08f25]
- Updated dependencies [1856ee0]
- Updated dependencies [70e6c17]
- Updated dependencies [5fc0db7]
  - @stackra/actions@0.4.0
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/iam@0.4.0
  - @stackra/filesystem@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [a60f4e9]
- Updated dependencies [c4443b5]
- Updated dependencies [b00096a]
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
- Updated dependencies [23e556c]
  - @stackra/actions@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/filesystem@0.3.0
  - @stackra/iam@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [2d5a888]
- Updated dependencies [1a9259b]
- Updated dependencies [5fa1a15]
- Updated dependencies [9085c41]
  - @stackra/actions@0.2.0
  - @stackra/errors@0.2.0
  - @stackra/iam@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/filesystem@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- f22123c: New `PaddleOcrTextExtractorDriver` (`./node`, `TextExtractor` `paddle_ocr`): OCR with Arabic through the self-hosted
  PaddleOCR service at `media.ocr.endpoint` (set per region), boxes put in logical reading order, hints outside
  `media.ocr.languages` refused. New `C2paContentCredentialsDriver` (`./node`, `ContentCredentials` `c2pa`): signs and
  reads C2PA manifests with c2pa-rs, the certificate chain and key from the secrets `MEDIA_C2PA_SIGNING_CERTIFICATE` and
  `MEDIA_C2PA_SIGNING_KEY`. New settings `media.ocr`, `media.c2pa`, `c2paSigningCertificate` and `c2paSigningKey`. New
  dependency `@contentauth/c2pa-node` (catalog `media`). Both drivers are certification pending.
- 6c05cfc: `MediaDisk.read(path)` gives the stored bytes for server-side work (memory and S3 disks; `FileNotFoundError` when
  missing). New `SharpImageTransformerDriver` (`./node`, `ImageTransformer` on sharp): EXIF orientation, fit inside the
  box without enlarging, composite `layers` (`ImageLayer`: `left`/`top` or `gravity`), re-encode without metadata. New
  `DocumentTextExtractorDriver` (`./node`, `TextExtractor`): DOCX body and PDF text layer read in process, so the file
  stays in region (R3-SO-13); it reports the language hints whose script it found. New dependencies sharp, unpdf and
  fflate (catalog `media`). Breaking for a custom `MediaDisk` driver: it must implement `read`.
- 20f3fe9: Media stores on the `FileSystem` disk of `@stackra/filesystem` (ADR 0465), so it runs on the memory, local, S3/R2, GCS
  and Encore bucket disks. Removed: the `MediaDisk` port, `MemoryMediaDiskDriver`, `S3MediaDiskDriver`, the
  `MediaObject`, `SignedUpload` and `UploadRequest` types (the last two live in `@stackra/filesystem/contracts`) and the
  `media.disk` setting (set `filesystem.disk`). `MediaLibrary` takes `FileSystem` and records each upload's bucket key
  and expiry beside it as `uploads/<id>.json` instead of signed metadata, so a disk that signs no metadata works; a claim
  of an upload signed before this change is refused as incomplete. `fakeUpload` needs the memory `FileSystem` disk.
- 2787c1e: Add `@stackra/media`: the `Bucket` kind with `BucketVisibility`, `MediaType` and `ImageFormat`; signed direct uploads
  that `MediaLibrary` issues and claims into a bucket (the `Upload` token, refused when foreign, expired, incomplete or
  outside the bucket's rules); the `MediaDisk` port with its memory and S3/R2 drivers; the `Uploader` port with its memory
  and HTTP drivers; `MediaConfig`; the `media.upload.create@1` action in `./node`; `useUpload` and `useImageVariant` in
  `./react`; and `fakeUpload` in `./testing`.
- 1785c8c: Add the `FileScanner` port with `ScanVerdict` and the `memory` (EICAR), `clamav` (clamd `INSTREAM`) and `guard_duty`
  (GuardDuty Malware Protection tag) drivers, chosen by the new `media.scanner` and `media.clamav` settings (ADR 0354).
  Add the `ImageTransformer`, `TextExtractor` (Arabic-capable OCR) and `ContentCredentials` (C2PA) ports in
  `./contracts`.

### Patch Changes

- ae3d280: Add the `@stackra/config/contracts` entry and move the `SecretStore` port into it (one symbol, one entry): import it from
  `@stackra/config/contracts`; `@stackra/config` no longer exports it. Dependants import from the new entry.
- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [f81699d]
- Updated dependencies [f7fb4ad]
- Updated dependencies [e7a388a]
- Updated dependencies [68dd2a5]
- Updated dependencies [e0f2fc8]
- Updated dependencies [2787c1e]
- Updated dependencies [df3f38b]
- Updated dependencies [4413118]
- Updated dependencies [a6ec591]
- Updated dependencies [38fb3e2]
- Updated dependencies [bc4acfc]
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [99665bb]
- Updated dependencies [8ead1a8]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [e7ee0a4]
- Updated dependencies [a701ccb]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [d156aa8]
- Updated dependencies [6dd5245]
- Updated dependencies [a289662]
- Updated dependencies [d72a734]
- Updated dependencies [2787c1e]
- Updated dependencies [20f3fe9]
- Updated dependencies [6919ebd]
- Updated dependencies [6f2c1f7]
- Updated dependencies [67aa168]
- Updated dependencies [82a533d]
- Updated dependencies [2787c1e]
- Updated dependencies [3312ef3]
- Updated dependencies [f0c9f64]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [0e7eb1f]
- Updated dependencies [3d0354e]
- Updated dependencies [3b19f6d]
- Updated dependencies [b163445]
- Updated dependencies [074d3e8]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [ca44233]
- Updated dependencies [62a97c0]
- Updated dependencies [47554e7]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/actions@0.1.0
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/filesystem@0.1.0
  - @stackra/iam@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
