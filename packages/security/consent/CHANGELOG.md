# @stackra/consent

## 0.39.0

### Patch Changes

- @stackra/actions@0.39.0
  - @stackra/database@0.39.0
  - @stackra/model@0.39.0
  - @stackra/storage@0.39.0
  - @stackra/ui@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/i18n@0.39.0
  - @stackra/support@0.39.0
  - @stackra/validation@0.39.0
  - @stackra/iam@0.39.0
  - @stackra/tenancy@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [f9d7761]
- Updated dependencies [7b479cf]
- Updated dependencies [a77a7f3]
  - @stackra/support@0.38.0
  - @stackra/ui@0.38.0
  - @stackra/contracts@0.38.0
  - @stackra/actions@0.38.0
  - @stackra/i18n@0.38.0
  - @stackra/iam@0.38.0
  - @stackra/tenancy@0.38.0
  - @stackra/database@0.38.0
  - @stackra/model@0.38.0
  - @stackra/storage@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/actions@0.37.1
  - @stackra/database@0.37.1
  - @stackra/model@0.37.1
  - @stackra/storage@0.37.1
  - @stackra/ui@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/i18n@0.37.1
  - @stackra/support@0.37.1
  - @stackra/validation@0.37.1
  - @stackra/iam@0.37.1
  - @stackra/tenancy@0.37.1

## 0.37.0

### Patch Changes

- 1bdec4d: `ConsentBanner` now puts "Reject all" first, as the privacy-preserving choice, and "Accept all" second with the same weight; "Manage" follows (STA-3799). Until a choice is made, nothing optional runs and the category switches stay off, so leaving the banner alone keeps the privacy-preserving default. It is drawn with `@stackra/ui`, so it follows light, dark and right-to-left, and its words are in all seven languages.
- Updated dependencies [b28861a]
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [6aa3de5]
- Updated dependencies [a758c17]
- Updated dependencies [0b28e1c]
- Updated dependencies [63ce4ec]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [fb4972d]
- Updated dependencies [1ff0cb6]
- Updated dependencies [e8c0bf2]
- Updated dependencies [59bd64d]
- Updated dependencies [ef7a475]
- Updated dependencies [d27fa09]
- Updated dependencies [b90acb3]
- Updated dependencies [70f442b]
- Updated dependencies [d2a50af]
- Updated dependencies [d88fdaa]
- Updated dependencies [f1e402b]
- Updated dependencies [324d78c]
- Updated dependencies [5c7f443]
- Updated dependencies [80dee5c]
- Updated dependencies [7c3699c]
- Updated dependencies [47cb720]
- Updated dependencies [1590f47]
- Updated dependencies [33a32a6]
- Updated dependencies [f135059]
- Updated dependencies [d80908e]
- Updated dependencies [6374f52]
- Updated dependencies [c497af8]
- Updated dependencies [bdefc19]
- Updated dependencies [af62775]
- Updated dependencies [b497540]
- Updated dependencies [139b2f7]
- Updated dependencies [bc5e0b6]
- Updated dependencies [9c9cf95]
- Updated dependencies [a519cb0]
- Updated dependencies [e57ebe3]
- Updated dependencies [ae71c4f]
- Updated dependencies [e5cf005]
- Updated dependencies [0c97d2f]
- Updated dependencies [8144045]
- Updated dependencies [26fbc08]
- Updated dependencies [709c80a]
- Updated dependencies [7d8d35f]
- Updated dependencies [eb088e1]
- Updated dependencies [9256b5b]
- Updated dependencies [7036724]
- Updated dependencies [be114b6]
- Updated dependencies [a05c8a2]
- Updated dependencies [cc206ea]
- Updated dependencies [7557c6f]
- Updated dependencies [6e55de0]
- Updated dependencies [a695726]
- Updated dependencies [00530b1]
- Updated dependencies [18abaa9]
- Updated dependencies [f30737a]
  - @stackra/actions@0.37.0
  - @stackra/ui@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/iam@0.37.0
  - @stackra/tenancy@0.37.0
  - @stackra/container@0.37.0
  - @stackra/database@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/support@0.37.0
  - @stackra/model@0.37.0
  - @stackra/storage@0.37.0
  - @stackra/errors@0.37.0
  - @stackra/i18n@0.37.0

## 0.36.1

### Patch Changes

- @stackra/actions@0.36.1
  - @stackra/database@0.36.1
  - @stackra/model@0.36.1
  - @stackra/storage@0.36.1
  - @stackra/ui@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/i18n@0.36.1
  - @stackra/support@0.36.1
  - @stackra/validation@0.36.1
  - @stackra/iam@0.36.1
  - @stackra/tenancy@0.36.1

## 0.36.0

### Patch Changes

- cb6eb77: Under `stackra dev`, the dev token now acts in a dev tenant by default, so a fresh app's tenant-owned writes work
  (STA-2829, found by the create smoke test: `POST /app/notes` answered 500, `Value for Note.tenantId is required`).
  `stackra dev` names the workspace's dev scope (the seeded dev user's id under the `scp_` prefix, so nothing is stored)
  in the dev key set (`stackra_dev_scope`), which `devSignInScope` (new, `@stackra/app/server`) reads. The generated
  boot of a service with `@stackra/iam`, `@stackra/app`, `@stackra/scope` and `@stackra/tenancy` adds that node under the
  root at the tenant level (`seedDevTenant`, new, `@stackra/tenancy/node`, over `seedScopeNode`, new,
  `@stackra/scope/node`) and gives the dev user owner there in that tenant's own partition (`seedDevOwner` takes the dev
  scope as a new optional fourth argument); without tenancy the node takes the first level the tree allows, and when the
  boot cannot add it, it warns and names `--platform`. `stackra dev token` defaults to that scope; `--scope` with
  `--scope-id` still names another, and `--platform` (new) mints the platform caller. Separately, a tenant-owned row
  written with no tenant (a platform caller's insert) is refused `tenant_required` (412) by `TenantRequiredSubscriber`
  (new, `@stackra/tenancy/node`), which the generated boot registers for a service that runs `@stackra/tenancy`, instead
  of the ORM's 500. Nothing dev-only runs outside `stackra dev`. Run `stackra gen`, then restart `stackra dev`.
  The generated files of `@stackra/segments`, `@stackra/consent`, `@stackra/loyalty-kit` and `@stackra/panel` are
  regenerated: only the order of the tenant field changes.
- Updated dependencies [e786245]
- Updated dependencies [cb6eb77]
- Updated dependencies [b9a59f8]
- Updated dependencies [80ffca2]
- Updated dependencies [5a63f34]
- Updated dependencies [557ccae]
  - @stackra/iam@0.36.0
  - @stackra/tenancy@0.36.0
  - @stackra/config@0.36.0
  - @stackra/ui@0.36.0
  - @stackra/actions@0.36.0
  - @stackra/database@0.36.0
  - @stackra/storage@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/i18n@0.36.0
  - @stackra/model@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/support@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [a9ec0c3]
- Updated dependencies [a1f251b]
- Updated dependencies [9648943]
- Updated dependencies [f697ee7]
- Updated dependencies [18a1acf]
- Updated dependencies [9648943]
- Updated dependencies [bc454f8]
- Updated dependencies [31613c2]
- Updated dependencies [5143aaf]
- Updated dependencies [b2e95b4]
- Updated dependencies [4f170a1]
- Updated dependencies [ad89035]
- Updated dependencies [dc2c4df]
- Updated dependencies [4a2a90f]
- Updated dependencies [6ad379f]
- Updated dependencies [5bc9dbe]
- Updated dependencies [1856557]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
- Updated dependencies [a7de8d2]
- Updated dependencies [8e0fd54]
  - @stackra/actions@0.35.0
  - @stackra/config@0.35.0
  - @stackra/database@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/model@0.35.0
  - @stackra/tenancy@0.35.0
  - @stackra/ui@0.35.0
  - @stackra/iam@0.35.0
  - @stackra/container@0.35.0
  - @stackra/storage@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/i18n@0.35.0
  - @stackra/support@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 50b80bb: Consent proofs can now be kept durably, and a guardian's consent can be verified by signing in (STA-2818, ADR 0454 note of 2026-11-26). `@stackra/consent/node` adds `PostgresConsentProofStoreDriver` (`postgres`) with the `ConsentProofEntry` model, its migration (`consent.consent_proof_entries`) and `CONSENT_ENTITIES`: tenant-owned under the forced `tenant_id` policy, append-only (UPDATE revoked and refused by a trigger), each subject's proofs a hash chain appended in a savepoint of the caller's transaction, with `ConsentProofWriteFailedError` after five lost races. `linkConsentProof` and `findConsentProofChainBreak` build and check that chain. The new `guardian_login` verifier, `GuardianLoginConsentVerifierDriver`, passes only a token `GuardianLoginAttestationIssuer` signed from the call's verified assurance within `guardianLoginMaxAgeMinutes` (default 5) of the sign-in, bound to the guardian, the person and the document and valid for `guardianLoginAttestationMinutes` (default 10); the proof keeps its id as the verification reference. `./testing` adds `describeConsentProofStoreConformance`. The default verifier stays `none` and the default store stays `memory`.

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
- Updated dependencies [b30777a]
- Updated dependencies [bea5ceb]
- Updated dependencies [14b5c87]
- Updated dependencies [1b022c7]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [a0f3ad6]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [72b14d3]
- Updated dependencies [fa7235b]
- Updated dependencies [8a465a8]
- Updated dependencies [9704a3b]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [8ca387c]
- Updated dependencies [a47d56a]
- Updated dependencies [3b2742a]
- Updated dependencies [8ca387c]
- Updated dependencies [6add9b1]
- Updated dependencies [80130cb]
- Updated dependencies [fd33bf4]
- Updated dependencies [850b9f1]
- Updated dependencies [2e0edff]
- Updated dependencies [ba35adf]
- Updated dependencies [3f09896]
- Updated dependencies [0c8927b]
- Updated dependencies [c4886cf]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/database@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/iam@0.34.0
  - @stackra/actions@0.34.0
  - @stackra/model@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/support@0.34.0
  - @stackra/ui@0.34.0
  - @stackra/container@0.34.0
  - @stackra/i18n@0.34.0
  - @stackra/storage@0.34.0
  - @stackra/tenancy@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
- Updated dependencies [e885a38]
  - @stackra/contracts@0.33.1
  - @stackra/storage@0.33.1
  - @stackra/iam@0.33.1
  - @stackra/actions@0.33.1
  - @stackra/ui@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/i18n@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/support@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [54aa1e7]
- Updated dependencies [4937622]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
- Updated dependencies [ad4e5bf]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
- Updated dependencies [41a5ff0]
- Updated dependencies [22493bf]
  - @stackra/actions@0.33.0
  - @stackra/i18n@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/iam@0.33.0
  - @stackra/ui@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/storage@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0
  - @stackra/support@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
- Updated dependencies [54db249]
  - @stackra/config@0.32.0
  - @stackra/ui@0.32.0
  - @stackra/actions@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/i18n@0.32.0
  - @stackra/iam@0.32.0
  - @stackra/storage@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/support@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [298af71]
- Updated dependencies [6473cf1]
- Updated dependencies [0f05f60]
- Updated dependencies [7179d1a]
  - @stackra/actions@0.31.0
  - @stackra/i18n@0.31.0
  - @stackra/ui@0.31.0
  - @stackra/iam@0.31.0
  - @stackra/storage@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/support@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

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
- Updated dependencies [85cd1b5]
- Updated dependencies [96b5241]
- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [0394e56]
- Updated dependencies [a426842]
- Updated dependencies [8c17109]
- Updated dependencies [8c17109]
- Updated dependencies [82dccb3]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [d3c8b27]
- Updated dependencies [d3c8b27]
  - @stackra/actions@0.30.0
  - @stackra/ui@0.30.0
  - @stackra/contracts@0.30.0
  - @stackra/iam@0.30.0
  - @stackra/errors@0.30.0
  - @stackra/container@0.30.0
  - @stackra/storage@0.30.0
  - @stackra/config@0.30.0
  - @stackra/i18n@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/support@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [3361957]
- Updated dependencies [b4b6422]
- Updated dependencies [45afd22]
  - @stackra/actions@0.29.0
  - @stackra/container@0.29.0
  - @stackra/iam@0.29.0
  - @stackra/storage@0.29.0
  - @stackra/ui@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/i18n@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0
  - @stackra/support@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [2b6f88c]
  - @stackra/actions@0.28.0
  - @stackra/iam@0.28.0
  - @stackra/storage@0.28.0
  - @stackra/ui@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/i18n@0.28.0
  - @stackra/support@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/iam@0.27.0
  - @stackra/actions@0.27.0
  - @stackra/storage@0.27.0
  - @stackra/ui@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/i18n@0.27.0
  - @stackra/support@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- 9b02a7c: A host binds the actions and queries of each package module it hosts, as it does that package's services: they are
  the module's surface, so a test or a client can call one by class (`run(EnrollMemberAction, …)`) without a host class
  injecting it. A published package's manifest lists its actions and queries in `services` with their constructor
  tokens, and the host wiring binds each one with them.
- Updated dependencies [9cee75d]
- Updated dependencies [e5da198]
  - @stackra/actions@0.26.0
  - @stackra/iam@0.26.0
  - @stackra/ui@0.26.0
  - @stackra/storage@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/i18n@0.26.0
  - @stackra/support@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/iam@0.25.0
  - @stackra/actions@0.25.0
  - @stackra/storage@0.25.0
  - @stackra/ui@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/i18n@0.25.0
  - @stackra/support@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies [35959f6]
- Updated dependencies [f86dec4]
  - @stackra/actions@0.24.0
  - @stackra/iam@0.24.0
  - @stackra/storage@0.24.0
  - @stackra/ui@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/i18n@0.24.0
  - @stackra/support@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [6edeee4]
- Updated dependencies [a42a80c]
- Updated dependencies [dee48f0]
  - @stackra/ui@0.23.0
  - @stackra/actions@0.23.0
  - @stackra/iam@0.23.0
  - @stackra/storage@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/i18n@0.23.0
  - @stackra/support@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies [786848c]
  - @stackra/actions@0.22.0
  - @stackra/iam@0.22.0
  - @stackra/storage@0.22.0
  - @stackra/ui@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/i18n@0.22.0
  - @stackra/support@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/actions@0.21.0
  - @stackra/storage@0.21.0
  - @stackra/ui@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0
  - @stackra/i18n@0.21.0
  - @stackra/iam@0.21.0
  - @stackra/support@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [667a3b5]
- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/actions@0.20.0
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/iam@0.20.0
  - @stackra/storage@0.20.0
  - @stackra/ui@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0
  - @stackra/i18n@0.20.0
  - @stackra/contracts@0.20.0
  - @stackra/support@0.20.0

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
  - @stackra/storage@0.19.0
  - @stackra/ui@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/i18n@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/support@0.19.0

## 0.18.1

### Patch Changes

- @stackra/iam@0.18.1
  - @stackra/actions@0.18.1
  - @stackra/storage@0.18.1
  - @stackra/ui@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/i18n@0.18.1
  - @stackra/support@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/iam@0.18.0
  - @stackra/actions@0.18.0
  - @stackra/storage@0.18.0
  - @stackra/ui@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/i18n@0.18.0
  - @stackra/support@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/iam@0.17.2
  - @stackra/actions@0.17.2
  - @stackra/storage@0.17.2
  - @stackra/ui@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/i18n@0.17.2
  - @stackra/support@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/iam@0.17.1
  - @stackra/actions@0.17.1
  - @stackra/storage@0.17.1
  - @stackra/ui@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/i18n@0.17.1
  - @stackra/support@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/actions@0.17.0
  - @stackra/storage@0.17.0
  - @stackra/ui@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/i18n@0.17.0
  - @stackra/support@0.17.0
  - @stackra/validation@0.17.0
  - @stackra/iam@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/actions@0.16.0
  - @stackra/storage@0.16.0
  - @stackra/ui@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/i18n@0.16.0
  - @stackra/iam@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0
  - @stackra/support@0.16.0

## 0.15.0

### Patch Changes

- @stackra/iam@0.15.0
  - @stackra/actions@0.15.0
  - @stackra/storage@0.15.0
  - @stackra/ui@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/i18n@0.15.0
  - @stackra/support@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/iam@0.14.4
  - @stackra/actions@0.14.4
  - @stackra/storage@0.14.4
  - @stackra/ui@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/i18n@0.14.4
  - @stackra/support@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/actions@0.14.3
  - @stackra/storage@0.14.3
  - @stackra/ui@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/i18n@0.14.3
  - @stackra/support@0.14.3
  - @stackra/validation@0.14.3
  - @stackra/iam@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/actions@0.14.2
  - @stackra/storage@0.14.2
  - @stackra/ui@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/i18n@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/iam@0.14.2
  - @stackra/contracts@0.14.2
  - @stackra/support@0.14.2

## 0.14.1

### Patch Changes

- @stackra/actions@0.14.1
  - @stackra/storage@0.14.1
  - @stackra/ui@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/i18n@0.14.1
  - @stackra/support@0.14.1
  - @stackra/validation@0.14.1
  - @stackra/iam@0.14.1

## 0.14.0

### Patch Changes

- @stackra/actions@0.14.0
  - @stackra/storage@0.14.0
  - @stackra/ui@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/i18n@0.14.0
  - @stackra/support@0.14.0
  - @stackra/validation@0.14.0
  - @stackra/iam@0.14.0

## 0.13.0

### Patch Changes

- @stackra/actions@0.13.0
  - @stackra/storage@0.13.0
  - @stackra/ui@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/i18n@0.13.0
  - @stackra/support@0.13.0
  - @stackra/validation@0.13.0
  - @stackra/iam@0.13.0

## 0.12.0

### Patch Changes

- @stackra/actions@0.12.0
  - @stackra/storage@0.12.0
  - @stackra/ui@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/i18n@0.12.0
  - @stackra/support@0.12.0
  - @stackra/validation@0.12.0
  - @stackra/iam@0.12.0

## 0.11.1

### Patch Changes

- @stackra/actions@0.11.1
  - @stackra/storage@0.11.1
  - @stackra/ui@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/i18n@0.11.1
  - @stackra/support@0.11.1
  - @stackra/validation@0.11.1
  - @stackra/iam@0.11.1

## 0.11.0

### Patch Changes

- @stackra/actions@0.11.0
  - @stackra/storage@0.11.0
  - @stackra/ui@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/i18n@0.11.0
  - @stackra/support@0.11.0
  - @stackra/validation@0.11.0
  - @stackra/iam@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/actions@0.10.0
  - @stackra/ui@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/i18n@0.10.0
  - @stackra/storage@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0
  - @stackra/iam@0.10.0
  - @stackra/support@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [681d01a]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/ui@0.9.0
  - @stackra/container@0.9.0
  - @stackra/actions@0.9.0
  - @stackra/storage@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0
  - @stackra/i18n@0.9.0
  - @stackra/iam@0.9.0
  - @stackra/support@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/iam@0.8.0
  - @stackra/actions@0.8.0
  - @stackra/storage@0.8.0
  - @stackra/ui@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/i18n@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0
  - @stackra/support@0.8.0

## 0.7.1

### Patch Changes

- @stackra/iam@0.7.1
  - @stackra/actions@0.7.1
  - @stackra/storage@0.7.1
  - @stackra/ui@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/i18n@0.7.1
  - @stackra/support@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- Updated dependencies [1f5bf76]
  - @stackra/iam@0.7.0
  - @stackra/actions@0.7.0
  - @stackra/storage@0.7.0
  - @stackra/ui@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/i18n@0.7.0
  - @stackra/support@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/actions@0.6.1
  - @stackra/storage@0.6.1
  - @stackra/ui@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/i18n@0.6.1
  - @stackra/support@0.6.1
  - @stackra/validation@0.6.1
  - @stackra/iam@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [e250d4f]
- Updated dependencies [d53d9d3]
- Updated dependencies [712fb89]
  - @stackra/iam@0.6.0
  - @stackra/ui@0.6.0
  - @stackra/actions@0.6.0
  - @stackra/storage@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/i18n@0.6.0
  - @stackra/support@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/iam@0.5.1
  - @stackra/actions@0.5.1
  - @stackra/storage@0.5.1
  - @stackra/ui@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/i18n@0.5.1
  - @stackra/support@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [d7f72d3]
- Updated dependencies [d7f72d3]
  - @stackra/i18n@0.5.0
  - @stackra/ui@0.5.0
  - @stackra/iam@0.5.0
  - @stackra/actions@0.5.0
  - @stackra/storage@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/support@0.5.0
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
- Updated dependencies [58c7da9]
- Updated dependencies [149ca06]
- Updated dependencies [1567384]
  - @stackra/actions@0.4.0
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/iam@0.4.0
  - @stackra/support@0.4.0
  - @stackra/ui@0.4.0
  - @stackra/storage@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0
  - @stackra/i18n@0.4.0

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
- Updated dependencies [895a526]
- Updated dependencies [9ed272a]
- Updated dependencies [6484453]
  - @stackra/actions@0.3.0
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/i18n@0.3.0
  - @stackra/iam@0.3.0
  - @stackra/storage@0.3.0
  - @stackra/support@0.3.0
  - @stackra/ui@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
- Updated dependencies [2d5a888]
- Updated dependencies [1a9259b]
- Updated dependencies [5fa1a15]
- Updated dependencies [9085c41]
- Updated dependencies [c4f295e]
  - @stackra/actions@0.2.0
  - @stackra/errors@0.2.0
  - @stackra/iam@0.2.0
  - @stackra/contracts@0.2.0
  - @stackra/ui@0.2.0
  - @stackra/storage@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/i18n@0.2.0
  - @stackra/support@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- fadd825: Consent evidence records (ADR 0454): `ConsentProofService.evidence(subject, document?)` returns a subject's proofs
  oldest first, each with who gave it, on whose behalf, the version and when.
- 0c46afb: Add `ConsentCategory.Marketing` for ads, pixels, conversions and audiences; the opt-in regimes `lgpd`, `pdpl_sa`,
  `pdpl_ae` and `dpdp` beside `gdpr` and `ccpa`; `consentModeSignals` (Google Consent Mode v2 from the ledger); and the
  `RegionSource` port (`./contracts`) with the Cloudflare `cf-ipcountry` driver, whose region the host feeds to
  `ConsentLedger.setRegion`. Labels in all seven locales.
- 2787c1e: Add `@stackra/consent`, visitor consent per ADR 0298: decline by default, Global Privacy Control refuses, and the
  decision stored with the policy version it answered. `.` ships the `ConsentConfig` configuration (`consent`:
  `categories`, `cookieName`, `expiryDays`, `policyVersion`, `regionDefaults`, `askOnFirstLaunch`) with its shipped schema
  `ConsentConfig$` and shape `ConsentOptions`; the `ConsentCategory`, `ConsentStatus` and `ConsentRegime` enums; the
  `ConsentLedger` service (`status`, `isGranted`, `isRequired`, `set`, `reset`, `setRegion`, `subscribe`, `revision`);
  and the `CookieConsentStoreDriver`, `StorageConsentStoreDriver` and `MemoryConsentStoreDriver` drivers. `./contracts`
  ships the `ConsentStore` port and the `ConsentRecord` type, `./react` the `useConsent` hook (one category for a banner,
  every category for a settings page; no decision state in a server render), and `./testing` the `fakeConsent` helper.
- 2e21e6a: Add the French, German, Spanish, Italian and Dutch `consent` catalogues (STA-788, ADR 0403).
- 99665bb: Server-side consent (ADR 0472). `@stackra/consent` adds the signed, short-lived `ConsentSnapshot`:
  `ConsentLedger.snapshotRequest` (what the client sends), `ConsentSnapshotIssuer` (re-applies the rules and signs
  through the `Signer` port), `ConsentSnapshotVerifier` (key, signature, lifetime, policy version, Global Privacy
  Control), the `ConsentSnapshotKeys` port with `signer` and `static` drivers, `SnapshotConsentCheckDriver`, the
  `CONSENT_SNAPSHOT_HEADER` (`Stackra-Consent`) and the `snapshotLifetimeMinutes` and `snapshotClockSkewSeconds`
  settings. `@stackra/actions` adds `CallOptions.consentSnapshot`, `ctx.consent()` verified once per call through the new
  `ConsentCheck` port (`CallConsent`, `ConsentRefusal`), refused without a snapshot or a bound check and never refusing
  the call, and the `grantedConsent` test helper.
- 8ead1a8: The consent snapshot travels (ADR 0472). `@stackra/actions` adds `requestCallOptions(request)`, which a generated
  endpoint spreads beside the verified actor to lift `Idempotency-Key` onto `idempotencyKey` and `Stackra-Consent` onto
  `consentSnapshot`, as sent, and `CALL_HEADERS` (`./contracts`) naming both. `@stackra/consent` adds the consent
  endpoint in a new `./node` entry: `IssueConsentSnapshotAction` (`POST /consent/snapshots`,
  `consent.consent_snapshot.issue@1`, public, for anonymous visitors and users) with its input and output and
  `ConsentSnapshotPermissions.issue` (L0); `CONSENT_SNAPSHOT_PATH`; and the client half, `consentSnapshotHeaders`, which
  fetches a snapshot of `ledger.snapshotRequest()`, refreshes it when the decision changes or nears expiry, and answers
  the `Stackra-Consent` header for a session's `headers()`. `CONSENT_SNAPSHOT_HEADER` is now `CALL_HEADERS.consentSnapshot`.
- 0ee0d06: Add versioned terms acceptance and server consent proofs (`ConsentProofService` over the new `ConsentProofStore` and
  `ConsentAuthority` ports, `MemoryConsentProofStoreDriver`, `TermsDocument`), consent given by one party on behalf of
  another with its relationship and policy version (`answerFor`, `ConsentAuthorityMissingError`,
  `needsGuardianConsent`), and the `./ui` entry with `ConsentBanner`, `ConsentPreferences`, `LegalPage` and
  `TermsPrompt` on `@stackra/ui`, with English and Arabic texts.
- 48e9fed: The consent verification method port (STA-1323, review A2-2): `ConsentVerifier` with `ConsentVerificationMethod` (card
  check, signed form, guardian login), `ConsentVerificationRequest` and `ConsentVerification` in `./contracts`.
  `ConsentProofService.answerFor` takes the method the market pack names with the flow's evidence and records the proof,
  with `verificationMethod` and `verificationReference`, only once the verifier passes it; otherwise it refuses with
  `ConsentNotVerifiedError`. `ConsentProofService` now takes a `ConsentVerifier`; the package ships the fail-closed
  `NoneConsentVerifierDriver`.
- 3a94a6e: Follow the phone's system-owned settings (STA-1536): the `SystemSettings` port with its memory driver and the abstract
  `ExpoSystemSettingsDriver` (App Tracking Transparency, Low Power Mode, an expensive connection, background refresh and
  the settings deep link), `createNotificationChannels` for one Android channel per category, `OutboundPush.channelId`,
  and `ConsentLedger.setAppTrackingDenied`, which refuses marketing on the client and in the signed snapshot.
- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.

### Patch Changes

- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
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
- Updated dependencies [dfa0c6a]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [6f2c1f7]
- Updated dependencies [e1dde33]
- Updated dependencies [6d04650]
- Updated dependencies [2787c1e]
- Updated dependencies [d9d5187]
- Updated dependencies [fd1a986]
- Updated dependencies [67aa168]
- Updated dependencies [82a533d]
- Updated dependencies [2787c1e]
- Updated dependencies [3312ef3]
- Updated dependencies [f0c9f64]
- Updated dependencies [9277eeb]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [d8ea8c2]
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
- Updated dependencies [8992b7a]
- Updated dependencies [d156aa8]
- Updated dependencies [2787c1e]
- Updated dependencies [a55aa40]
- Updated dependencies [cbc545c]
- Updated dependencies [2787c1e]
- Updated dependencies [dacb5c2]
- Updated dependencies [fd13f0e]
- Updated dependencies [349db18]
- Updated dependencies [1271b88]
- Updated dependencies [f04fec9]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [897ef24]
- Updated dependencies [9fa447e]
- Updated dependencies [5ae6115]
- Updated dependencies [d41fc93]
- Updated dependencies [9fa447e]
- Updated dependencies [d44e69c]
- Updated dependencies [9fa447e]
- Updated dependencies [b58ebce]
- Updated dependencies [3f2898c]
- Updated dependencies [9fa447e]
- Updated dependencies [69e90f1]
- Updated dependencies [9fa447e]
- Updated dependencies [1c29328]
- Updated dependencies [57f55b7]
- Updated dependencies [2e21e6a]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [e193feb]
- Updated dependencies [65da65c]
- Updated dependencies [65da65c]
- Updated dependencies [69e90f1]
- Updated dependencies [3f2898c]
- Updated dependencies [69e90f1]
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
  - @stackra/ui@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/iam@0.1.0
  - @stackra/i18n@0.1.0
  - @stackra/storage@0.1.0
  - @stackra/support@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
