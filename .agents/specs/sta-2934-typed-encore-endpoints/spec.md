# Feature Specification: typed Encore endpoints behind the app's own auth handler (opt-in)

**Feature Branch**: `figentra/sta-2934-typed-encore-endpoints`

**Created**: 2026-11-30

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: leader

**Linear**: STA-2934

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: Window C (Academorix launches on Stackra). Gen writes every action and query as an Encore `api.raw`
endpoint, `auth: false` to Encore, authenticated by Stackra's `CallAuthenticator` (ADR 0237, STA-2577 note). An
existing Encore app such as Academorix has its own auth handler, which resolves the tenant from the session and checks
the `X-Tenant-Hint` header against the caller's memberships, and its API inventory and generated client depend on
Encore's typed endpoints. The raw adapters skip that auth handler and erase the endpoint types. The CTO asked for an
opt-in mode on 30 November (priority 1): typed `api<Input, Output>()` endpoints from each action's schemas, the action
pipeline inside, auth through the app's own auth handler, and an `encore gen client` that is byte-identical on a
converted fixture.

### Sources

- FR-001: `packages/foundation/contracts/src/core/types/service-definition.type.ts` (`ServiceDefinition`), ADR 0295
  (decisions 1 and 4: one static `define*` call)
- FR-002 to FR-005: `packages/developer/gen/src/core/functions/emit-encore-api.function.ts` (the raw adapters),
  ADR 0237 (STA-2577 note), ADR 0294 (decision 21: the derived endpoint)
- FR-006 to FR-009: `packages/developer/gen/src/core/functions/emit-encore-http.function.ts` and
  `packages/runtime/app/src/server/functions/serve-guarded-call.function.ts` (the order of checks a call runs through),
  ADR 0437 (server-check order), ADR 0098 (the actor from the credential), ADR 0209 (token forwarding)
- FR-010: ADR 0294 (decision 22: a refusal carries its fix)
- FR-012: `packages/developer/repo-checks/src/node/functions/check-encore-service.function.ts` (the tsconfig paths a
  service may carry), `packages/developer/cli/src/node/encore/functions/prepare-encore-service.function.ts` (what
  `stackra encore:prepare` rewrites), Encore's bundler (it resolves `~encore/*` only through a tsconfig path)
- FR-014: `packages/runtime/app/src/server/types/key-call-options.type.ts` (an API key's credential, origin and
  sandbox, which `answerTyped` does not pass), `packages/runtime/app/src/server/types/call-auth-data.type.ts` (`call`
  marks a key), the adversarial verify of PR #1210 (finding M1) and the CTO's ruling of 2026-11-30 to fail closed
- FR-013: `packages/runtime/app/src/server/functions/api-cache-control.function.ts` (`apiCacheControl`), ADR 0325
  (rule 22), the CTO's rulings of 2026-11-30 on PR #1210 (every authenticated typed answer is `private, no-store`;
  an anonymous one `no-store`), Encore's `Header<"Cache-Control">` response fields (`encore.dev/api`)
- FR-002, FR-011: the Window C example (Academorix branch `feat/stackra-gen-example-2026-11-30` at `ed1845a76`, `@stackra`
  0.33.0): gen wrote `api.raw` with `expose: true, auth: false` answered by `answerCall`

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: apps/docs (the typed-endpoint note on ADR 0237 only)
- **Services touched**: none (a service opts in through its `stackra.config.ts`)
- **Packages touched**: packages/foundation/contracts (`EncoreEndpointMode`, `EncoreEndpointsDefinition`,
  `ServiceDefinition.encore`), packages/runtime/app (`serveTypedCall`, `ENCORE_ERROR_CODES`, `TypedCallOptions`,
  `TypedCallAnswer` on `./server`), packages/developer/gen (the typed endpoints, the wire types, `answerTyped`,
  `checkEncoreEndpoints`), packages/developer/repo-checks (`ENCORE_GEN_PATHS`: `checkEncoreService` accepts Encore's
  `~encore/*` path), packages/developer/cli (`stackra encore:prepare` keeps it)
- **Public contract change**: additive. `defineService` takes an optional `encore.endpoints` section; without it gen
  writes exactly what it wrote before (the raw goldens are unchanged). `@stackra/app/server` exports `serveTypedCall`,
  `ENCORE_ERROR_CODES` and two types; `@stackra/contracts` exports `EncoreEndpointMode` and `EncoreEndpointsDefinition`;
  `@stackra/gen` exports `checkEncoreEndpoints`; `@stackra/repo-checks/node` exports `ENCORE_GEN_PATHS`. A service
  tsconfig may now carry `"~encore/*": ["./encore.gen/*"]` beside its imports paths (validate accepts it, prepare keeps
  it). New gen refusal codes: `encore_endpoints_invalid`, `encore_actor_unresolved`, `encore_typed_tsconfig_path`,
  `encore_typed_stream`, `encore_typed_shape`, `encore_typed_query_shape`, `encore_typed_reserved_field`. A typed
  endpoint answers `<Output>Answer` (its output plus `cacheControl: Header<"Cache-Control">`), so its Encore client
  reads `cacheControl` from the response header.
- **Cross-service events**: none
- **Tenancy and data**: in typed mode the call's actor, and with it the tenant (`scopeId`), comes only from the auth data
  the app's own Encore auth handler returned, mapped by the function the service names; never from a body field, a
  path parameter or a header. A tenant the edge signed still wins over a different one (403), as in raw mode. An
  API key is refused in typed mode (FR-014), since its scopes and sandbox flag cannot reach the call.
- **Security and privacy**: HIGH. The typed mode moves authentication from `CallAuthenticator` to the host app's auth
  handler. Guards still run (over the request without its body), a missing actor is the generic 401, an anonymous call
  runs only where the action lists the anonymous actor, `credentials: "ignore"` still drops the credential, path
  parameters win over the input, and no user token is held for forwarding. An edge-signed body cannot be checked
  (Encore parsed it), so such a request is refused, never let through.
- **Secrets**: none
- **ADR needed**: yes, an amendment note on ADR 0237 (Accepted): the typed opt-in beside the STA-2577 raw rule
- **New dependencies**: none (the generated files import `encore.dev` and `~encore/auth`, which an Encore app has)
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: ADR 0237 (amendment note), `packages/developer/gen/README.md` (the typed mode),
  `packages/developer/gen/__golden__/README.md` (the `typed-endpoints` fixture), `packages/runtime/app/README.md`
  (`serveTypedCall`), changesets for `@stackra/contracts`, `@stackra/app`, `@stackra/gen`, `@stackra/repo-checks` and
  `@stackra/cli`
- **Lane**: full (a security boundary)
- **Change risk**: R3 (authentication path of a service that opts in; raw mode unchanged)

## Glossary _(full lane)_

- **Raw mode**: the default; every endpoint is `api.raw`, `auth: false` to Encore, guarded and authenticated by
  `serveGuardedCall` and `CallAuthenticator`.
- **Typed mode**: `encore.endpoints.mode: EncoreEndpointMode.Typed`; each action and query is `api<Input, Output>()`,
  `auth: true` unless it lists the anonymous actor, answered by `answerTyped` and `serveTypedCall`.
- **Auth data**: what the app's own Encore auth handler returns (`getAuthData()` of `~encore/auth`).
- **Actor function**: the host's exported `(authData) => Actor`, named by `encore.endpoints.actor`.
- **Wire types**: the TypeScript interfaces and aliases gen writes into `api.ts` from the manifest's JSON Schemas.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - An existing Encore app keeps its auth handler (Priority: P1)

Academorix opts its service into typed mode and names its actor function. Every action endpoint is `auth: true` to
Encore, so its own auth handler (session, tenant hint against memberships) runs first; the action pipeline runs as the
actor that function maps from the auth data, in the auth data's tenant.

**Independent Test**: `serveTypedCall` unit tests; the `typed-endpoints` golden; the Encore runtime proof on box 2.

**Acceptance Scenarios**:

1. **Given** a typed service and a caller the auth handler accepts, **When** it calls an action, **Then** the pipeline
   runs as the mapped actor with the auth data's tenant.
2. **Given** no credential, **When** it calls an action that does not list the anonymous actor, **Then** Encore answers
   unauthenticated before the handler runs, and `serveTypedCall` would answer the generic 401 too.
3. **Given** an action that lists the anonymous actor, **When** a caller with no credential calls it, **Then** it runs
   as a new anonymous visitor in no tenant (or the edge-signed one).

### User Story 2 - The generated client stays the same (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a hand-written Encore service with typed endpoints and the same service converted to Stackra actions in
   typed mode, **When** `encore gen client --lang=typescript` runs on both apps, **Then** the two clients are
   byte-identical.

### User Story 3 - Gen refuses what a typed endpoint cannot carry (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a `stream: true` action in a typed service, **Then** gen refuses `encore_typed_stream`.
2. **Given** an input or output that is not an object, or a schema no manifest holds, **Then** `encore_typed_shape`.
3. **Given** a GET input field that is an object or a list of objects, **Then** `encore_typed_query_shape`.
4. **Given** a malformed section or an actor function the member does not export, **Then** `encore_endpoints_invalid`
   or `encore_actor_unresolved`.
5. **Given** a typed service whose `tsconfig.json` does not map `~encore/*` to `./encore.gen/*`, **Then**
   `encore_typed_tsconfig_path` (Encore's bundler resolves the generated `~encore/auth` import only through it).
6. **Given** an output with a field named `cacheControl`, **Then** `encore_typed_reserved_field` (the answer type sends
   that field as the `Cache-Control` header).

### User Story 4 - A typed answer is never cached as shared data (Priority: P1)

A typed endpoint behind the app's auth handler answers tenant data, so ADR 0325 rule 22 applies to it as to a raw one.

**Acceptance Scenarios**:

1. **Given** an authenticated caller, **When** a typed call succeeds, **Then** the answer carries
   `Cache-Control: private, no-store`.
2. **Given** an anonymous caller with no credential, **When** an anonymous-allowing typed call succeeds, **Then** the
   answer carries `Cache-Control: no-store`.

### User Story 5 - An API key never runs typed with its scopes dropped (Priority: P1)

A typed endpoint passes no credential, origin or sandbox to the call, so an API key's scopes and sandbox flag would be
lost. The typed call refuses an API key instead of running it as the key's user.

**Acceptance Scenarios**:

1. **Given** auth data that marks an API key (an `api_client` actor, a `call`, `credential`, `scopes` or `sandbox`
   field, or a declared `keyFields` field), **When** a typed call runs, **Then** it is refused with the generic 403 and
   never reaches the pipeline.

### Edge Cases

- **EC-01**: A typed service's controllers stay raw (`answerCall`, `CallAuthenticator`): they are hand-written HTTP.
- **EC-02**: An action without input is `api({ ... }, (): Promise<OutputAnswer> => ...)`; without output, its answer
  type is `NoContentAnswer` (the `Cache-Control` header alone, an empty body).
- **EC-03**: Two schemas of one class name are both named with their module first; a class whose name a wire type took
  is imported under an alias.
- **EC-04**: A hosted package's entry is typed from its package's manifest schemas.
- **EC-05**: Encore splits a `Cookie` header into parts; `answerTyped` joins them back with `; ` for the CSRF guard.
- **EC-06**: Without `actor`, the auth data must carry `actor` itself (Stackra's `CallAuthData`); the host's TypeScript
  refuses one that does not.
- **EC-07**: A `credentials: "ignore"` action drops the auth data, so a key presented to it runs the call anonymous,
  as in raw mode; the key is never used.
- **EC-08**: A `tsconfig.json` whose `~encore/*` entry is commented out does not count as mapped (it is parsed as
  JSONC).

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `defineService` SHALL take an optional `encore.endpoints` section: `mode` (`EncoreEndpointMode.Raw`, the
  default, or `Typed`) and, for typed, an optional `actor: { from, name }`.
- **FR-002**: WHEN a service is in typed mode, gen SHALL write each action and query with an endpoint as
  `api<Input, Output>({ method, path, expose: true, auth })` typed by wire types written into the same file from the
  manifest's JSON Schemas, with `auth: true` unless the entry lists the anonymous actor.
- **FR-003**: THE typed endpoint SHALL run `new ActionPipeline(container).execute(<class>, input, { actor,
...requestCallOptions(request) })` through `answerTyped`.
- **FR-004**: THE wire types and typed endpoints SHALL carry no comment before them (Encore reads one as documentation).
- **FR-005**: WHEN a service is in raw mode or has no section, gen SHALL write exactly the raw adapters it wrote before.
- **FR-006**: `answerTyped` SHALL take the actor only from `getAuthData()` through the configured actor function (or the
  auth data's `actor`), never from a header, the body or a path parameter.
- **FR-007**: `serveTypedCall` SHALL run every request guard on the request Encore received, answer a guard refusal or a
  missing actor with the generic `request_refused` 401 or 403, keep a rate-limited refusal's envelope (429), run an
  anonymous-allowing call with no actor as a new visitor, refuse an anonymous actor from the auth data on a call that
  does not list it, refuse an actor whose tenant differs from the edge-signed one (403), drop the auth data of a
  `credentials: "ignore"` action, and hold no user token for forwarding.
- **FR-008**: A refusal of the call SHALL be thrown as Encore's `APIError` with the code from `ENCORE_ERROR_CODES` and
  the error envelope as its details; the output SHALL be the JSON a raw adapter sends.
- **FR-009**: THE path parameters SHALL win over the parsed input.
- **FR-010**: Gen SHALL refuse `encore_endpoints_invalid`, `encore_actor_unresolved`, `encore_typed_stream`,
  `encore_typed_shape`, `encore_typed_query_shape` and `encore_typed_reserved_field` as described in User Story 3.
- **FR-011**: On a converted fixture `encore gen client` SHALL print the same bytes for the hand-written and the
  generated service.
- **FR-012**: Gen SHALL refuse a typed service whose `tsconfig.json` lacks `"~encore/*": ["./encore.gen/*"]`
  (`encore_typed_tsconfig_path`); `stackra validate --repository` SHALL accept that exact entry beside the imports
  paths and `stackra encore:prepare` SHALL keep it; gen SHALL read the path from the tsconfig parsed as JSONC.
- **FR-013**: EVERY successful typed answer SHALL carry `Cache-Control` through its answer type's
  `cacheControl: Header<"Cache-Control">` field: `private, no-store` WHEN the actor is verified or the request carries
  an `Authorization` header or a cookie (ADR 0325 rule 22), `no-store` otherwise.
- **FR-014**: WHEN a typed call's auth data marks an API key (an `api_client` actor, a `call`, `credential`, `scopes`
  or `sandbox` field, or a field named in `encore.endpoints.actor.keyFields`), `serveTypedCall` SHALL refuse it with
  the generic 403 and never run it.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN a typed service is generated THE endpoints file SHALL hold `api<Input, Output>()` endpoints with
  `auth: true` for every non-anonymous action and `answerTyped` in its `http.ts`.
- **AC-002**: WHEN a typed call has no actor and does not list the anonymous actor THE call SHALL be refused 401 and
  never run.
- **AC-003**: WHEN the actor's tenant differs from the edge-signed tenant THE call SHALL be refused 403.
- **AC-004**: WHEN the call refuses THE answer SHALL be Encore's code for the kind with the envelope as details.
- **AC-005**: WHEN the converted fixture runs `encore gen client` THE client SHALL be byte-identical to the
  hand-written app's.
- **AC-006**: WHEN no section is set THE generated files SHALL be byte-identical to before (every existing golden).
- **AC-007**: WHEN an authenticated typed call succeeds THE answer SHALL carry `Cache-Control: private, no-store`, and
  an anonymous one with no credential `Cache-Control: no-store`.
- **AC-008**: WHEN a typed service declares a call a typed endpoint cannot carry, a malformed section or no `~encore/*` path THE gen SHALL refuse it with the matching code and its fix.
- **AC-010**: WHEN a typed call's auth data marks an API key THE call SHALL be refused 403 and never run.
- **AC-011**: WHEN a typed service's tsconfig has the `~encore/*` entry only in a comment THE gen SHALL refuse `encore_typed_tsconfig_path`.
- **AC-009**: WHEN a typed service maps `~encore/*` to `./encore.gen/*` in its `tsconfig.json` THE repository check SHALL accept it and `stackra encore:prepare` SHALL keep it.

## Success Criteria _(mandatory)_

- **SC-001**: `serve-typed-call.function.test.ts` proves FR-007 and FR-008 and fails without the tenant and anonymous
  checks — verified by: unit
- **SC-002**: `emit-encore-api.function.test.ts`, `emit-encore-http.function.test.ts`, `encore-wire-types.function.test.ts`
  and the `typed-endpoints` golden prove FR-002 to FR-006 and FR-009 — verified by: unit
- **SC-003**: `check-encore-endpoints.function.test.ts` and `read-member-facts.function.test.ts` prove FR-001,
  FR-010 and FR-012; `check-encore-service.function.test.ts` and `encore-prepare.command.test.ts` prove FR-012 —
  verified by: unit
- **SC-004**: every existing golden is unchanged — verified by: unit
- **SC-005**: on box 2, `encore gen client` on the hand-written and the converted app prints identical bytes, and a real
  Encore run of a typed demo service shows the auth handler's actor and tenant reaching the pipeline — verified by:
  manual (proof logs)
- **SC-006**: `serve-typed-call.function.test.ts` and `emit-encore-api.function.test.ts` prove FR-013 and fail without
  the header; a real Encore run answers every authenticated 200 with `Cache-Control: private, no-store` — verified by:
  unit and manual (proof logs)

## Compatibility and migration

- Nothing changes for a service without the section. A service that opts in keeps its routes and endpoint names; its
  callers now authenticate through the app's auth handler, so a Stackra bearer the handler does not accept is refused.
- The Encore client of a typed service is the typed one (`(params: Input) => Promise<Output>`), not the raw
  `(method, body)` one; clients generated from the manifest (ADR 0260) are unchanged.

## Risks

- **R-1**: Guards see no body in typed mode, so an edge-signed body is refused. A typed service is one an app's own
  gateway fronts; the edge signature stays the raw mode's.
- **R-2**: A typed answer sets only the response headers its type declares, so `answerHttp`'s CORS headers are not
  added (Encore's own CORS config owns them in typed mode). `Cache-Control` is declared: each endpoint answers
  `<Output>Answer` (`NoContentAnswer` for no output), its output plus `cacheControl: Header<"Cache-Control">`, which
  `answerTyped` sets from `serveTypedCall`: `private, no-store` for every authenticated answer (ADR 0325 rule 22, a
  verified actor or a signed-in request through `apiCacheControl`) and `no-store` for an anonymous one, since a typed
  endpoint states no cache profile and Encore's generated client requires the header on every answer. An output field
  named `cacheControl` is refused (`encore_typed_reserved_field`).
- **R-5**: A typed endpoint reads its body as Encore parses it, and Encore parses a `text/plain` body as JSON, so a
  cross-site form post reaches it. A service whose callers sign in with a cookie keeps `OriginGuard` and `CsrfGuard`
  wired (the typed-service checklist in `packages/developer/gen/README.md`).
- **R-6**: The key refusal is as complete as the host's declaration: a host whose auth data marks a key with a field
  other than `call`, `credential`, `scopes` or `sandbox` names it in `keyFields`.
- **R-4 (known limit)**: our own refusals of a typed call (the 400 and 403 `APIError`s `answerTyped` throws) carry no
  `Cache-Control`, although the CTO ruled on 2026-11-30 that they send `private, no-store`. Encore 1.58.8 gives a typed
  endpoint no way to set a header on an error: `APIError` takes only a code, a message, a cause and details
  (`encore.dev/api/error.ts`), and a middleware's `HandlerResponse.header` applies only to a successful answer. The one
  workaround, a service middleware that catches the `APIError` and answers a `HandlerResponse` with the status override
  and the header, was run on box 2 (`/work/stackra-b2/wt/2934cc-probe2.sh`): the header is sent, but the body is
  re-encoded against the endpoint's answer type (`{}`, the error envelope lost) and Encore records the call as
  `code=ok`, so the client, the dashboard and the error metrics would all misread the refusal. It is not shipped. Encore's
  own 401 (the auth handler's refusal) does answer `private, no-store`; a refusal envelope holds no record data. Revisit
  when Encore lets an `APIError` carry headers.
- **R-3**: An anonymous typed call gets a new visitor id each call (no signed visitor cookie can be set on a typed
  answer).

## Out of scope

- Adopting a host's existing endpoint names (another Window C item); typed endpoints are named by key and version.
- Typed controllers: a controller stays raw.
- The multi-member Encore app layout (another Window C item).

## Assumptions

- The host app declares an Encore auth handler, so `~encore/auth` exports `getAuthData`.

## Open questions

None.

## Amendments

- 2026-11-30 · Claude (STA-2934 session) · FR-013, User Story 4, AC-007 to AC-009, SC-006 and R-4 added after the CTO's
  `Cache-Control` rulings on PR #1210; FR-010 and User Story 3 name `encore_typed_reserved_field`.
- 2026-11-30 · Claude (STA-2934 session) · after the adversarial verify: FR-014, User Story 5, AC-010, AC-011, EC-07,
  EC-08, R-5 and R-6 (M1: API keys refused; L5: the tsconfig read as JSONC; L4: the cookie-guard checklist).

## Status history

- 2026-11-30 · — → Draft · Claude (STA-2934 session) · created from the branch's diff
- 2026-11-30 · Draft → Clarified · Claude (STA-2934 session) · clarifications complete
- 2026-11-30 · Clarified → Planned · Claude (STA-2934 session) · plan.md — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 · Planned → Tasked · Claude (STA-2934 session) · tasks.md
- 2026-11-30 · Tasked → Implementing · Claude (STA-2934 session) · T001 to T010 on the branch
