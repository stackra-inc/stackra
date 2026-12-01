# Implementation Plan: typed Encore endpoints behind the app's own auth handler (opt-in)

**Spec**: `.agents/specs/sta-2934-typed-encore-endpoints/spec.md` · **Linear**: STA-2934 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2934-typed-encore-endpoints/spec.md`

## Summary

`defineService` gains an optional `encore.endpoints` section. Gen reads it statically (`readMemberFacts`) into the IR.
In typed mode `emitEncoreApi` writes wire types from the manifest's JSON Schemas (`encoreWireTypes`) and one
`api<Input, Output>()` per action and query, `auth: true` unless anonymous, calling `answerTyped`; `emitEncoreHttp` adds
`answerTyped` (`encoreTypedBridge`), which rebuilds the request from `currentRequest()`, maps `getAuthData()` through
the host's actor function and runs `serveTypedCall` (`@stackra/app/server`). `checkEncoreEndpoints` refuses what a
typed endpoint cannot carry. Raw mode is untouched: the action and controller targets moved into
`encoreAdapterTargets`, and every existing golden is byte-identical.

## Technical Context

- **Language**: TypeScript (ESM), Node 24
- **Members**: `packages/foundation/contracts`, `packages/runtime/app`, `packages/developer/gen`,
  `packages/developer/repo-checks`, `packages/developer/cli`
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022); the gen golden fixtures (STA-1320); Encore 1.58.8 on box 2
- **Storage**: none
- **Runtime target**: node (the generated files, `serveTypedCall`); gen's core is isomorphic

## Constitution Check

| Law                                   | Result | Note                                                                              |
| ------------------------------------- | ------ | --------------------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | `@stackra/app` imports no Encore; the Encore calls are in generated files only    |
| Secrets (ADR 0009)                    | PASS   | no secret read or written; no token held or logged                                |
| Security                              | PASS   | actor only from verified auth data; guards, tenant check and anonymous rules kept |
| HTTP and events                       | PASS   | same routes, methods and refusal envelopes; Encore codes for the status           |
| Tenancy                               | PASS   | tenant from the auth data; the edge-signed tenant still wins over a different one |
| Delegation                            | PASS   | one session, one branch                                                           |
| Not built yet (ADR 0011)              | PASS   | no gateway service added                                                          |
| Test placement (ADR 0022)             | PASS   | tests beside each changed file; one new golden                                    |
| Versions and catalogs                 | PASS   | no dependency added                                                               |
| Deploy modes (ADR 0076)               | PASS   | same everywhere                                                                   |
| Licence tier (ADR 0077)               | PASS   | free                                                                              |
| Docs and ADRs                         | PASS   | ADR 0237 amendment note, READMEs, changesets                                      |

## Deploy modes

| Mode       | Behaviour                                         |
| ---------- | ------------------------------------------------- |
| SaaS       | same; a service opts in through stackra.config.ts |
| On-prem    | same                                              |
| Air-gapped | same                                              |

## Correctness properties

- **P-001**: for every typed call, the actor `execute` receives is the mapped auth-data actor, or a new anonymous visitor only when the call lists the anonymous actor; otherwise the call does not run — Validates: FR-006, FR-007
- **P-002**: for every typed call with an edge-signed tenant, an actor of another tenant never runs — Validates: FR-007
- **P-003**: for every refusal kind, the Encore code is defined and the envelope is the refusal's — Validates: FR-008
- **P-004**: for every member without the section, the generated tree equals the raw one — Validates: FR-005
- **P-005**: for every typed endpoint, the path parameters override same-named input fields — Validates: FR-009
- **P-006**: for every `defineService` call, the IR's `encoreEndpoints` holds the section's mode and actor as written, and none when the section is absent — Validates: FR-001
- **P-007**: for every typed action or query with an endpoint, the endpoints file holds one `api<Input, OutputAnswer>()` with the entry's method and path, `auth: true` unless the entry lists the anonymous actor, typed by wire types written into the same file, running the action pipeline through `answerTyped` — Validates: FR-002, FR-003
- **P-008**: for every typed endpoint, wire type and answer type, no comment precedes its declaration — Validates: FR-004
- **P-009**: for every typed service with a call a typed endpoint cannot carry, a malformed section or no `~encore/*` path, gen answers the matching refusal code with its fix, and the repository check and `stackra encore:prepare` accept and keep that exact path — Validates: FR-010, FR-012
- **P-010**: for every converted fixture, `encore gen client` prints the same bytes for the hand-written and the generated service — Validates: FR-011
- **P-012**: for every typed call whose auth data marks an API key, the answer is the generic 403 and `execute` never runs — Validates: FR-014
- **P-013**: for every tsconfig text, the `~encore/*` path counts only when the JSONC-parsed `compilerOptions.paths` maps it to exactly `["./encore.gen/*"]` — Validates: FR-012
- **P-011**: for every successful typed call, the answer's `Cache-Control` is `private, no-store` when the actor is verified or the request signed in, and `no-store` otherwise — Validates: FR-013

## Architecture overview

Gen: `readMemberFacts` → `MemberIR.encoreEndpoints` → `checkEncoreEndpoints` (refusals) → `emitEncoreApi` (wire types
and typed endpoints) and `emitEncoreHttp` (+ `encoreTypedBridge`). Runtime: the generated `answerTyped` → `serveTypedCall`
→ the action pipeline. Encore's auth handler runs before `answerTyped`.

## Components and responsibilities

- `EncoreEndpointMode`, `EncoreEndpointsDefinition` (contracts): the section's types.
- `readMemberFacts`, `discoverMember` (gen node): read the section.
- `encoreAdapterTargets` (gen): the action and controller targets, shared by the emitter and the check.
- `encoreWireTypes`, `schemaKeyOf`, `encoreSchemasOf` (gen): the wire types.
- `emitEncoreApi`, `emitEncoreHttp`, `encoreTypedBridge` (gen): the files.
- `checkEncoreEndpoints` (gen): the refusals.
- `ENCORE_GEN_PATHS`, `checkEncoreService` (repo-checks) and `prepareEncoreService` (cli): the `~encore/*` path.
- `serveTypedCall`, `ENCORE_ERROR_CODES` (app server): the call's checks and answer.

## Files and folders

```text
apps/docs/src/docs/adr/
└── 0237-generated-api-gateway-in-four-layers.mdx
packages/foundation/contracts/
├── stackra.manifest.json
└── src/core/
    ├── enums/encore-endpoint-mode.enum.ts
    ├── enums/__tests__/encore-endpoint-mode.enum.test.ts
    ├── types/encore-endpoints-definition.type.ts
    ├── types/service-definition.type.ts
    └── index.ts
packages/runtime/app/
├── README.md
└── src/server/
    ├── constants/encore-error-codes.constant.ts
    ├── constants/typed-key-fields.constant.ts
    ├── functions/serve-typed-call.function.ts
    ├── functions/__tests__/serve-typed-call.function.test.ts
    ├── types/typed-call-answer.type.ts
    ├── types/typed-call-options.type.ts
    └── index.ts
packages/developer/gen/
├── README.md
├── __golden__/README.md
├── __golden__/typed-endpoints/
└── src/
    ├── core/functions/check-encore-endpoints.function.ts
    ├── core/functions/emit-encore-api.function.ts
    ├── core/functions/emit-encore-http.function.ts
    ├── core/functions/encore-adapter-targets.function.ts
    ├── core/functions/encore-schemas-of.function.ts
    ├── core/functions/encore-typed-bridge.function.ts
    ├── core/functions/encore-wire-types.function.ts
    ├── core/functions/generate-member.function.ts
    ├── core/functions/parse-jsonc.function.ts
    ├── core/functions/schema-key-of.function.ts
    ├── core/types/encore-adapter-targets.type.ts
    ├── core/types/encore-wire-types.type.ts
    ├── core/types/member-ir.type.ts
    ├── core/index.ts
    ├── node/functions/read-member-facts.function.ts
    ├── node/functions/discover-member.function.ts
    └── node/types/member-facts.type.ts
packages/developer/repo-checks/src/node/
├── constants/encore-gen-paths.constant.ts
├── functions/check-encore-service.function.ts
└── index.ts
packages/developer/cli/src/node/encore/functions/
└── prepare-encore-service.function.ts
```

## Data models and migrations

none

## Contracts

- `ServiceDefinition.encore?: { endpoints?: EncoreEndpointsDefinition }`;
  `EncoreEndpointsDefinition = { mode: EncoreEndpointMode; actor?: { from: string; name: string } }`.
- `serveTypedCall(options: TypedCallOptions): Promise<TypedCallAnswer>`; `ENCORE_ERROR_CODES: Record<ErrorKind, string>`.
- `checkEncoreEndpoints(ir, manifest): GenError[]` and the six refusal codes.
- `ENCORE_GEN_PATHS` (`@stackra/repo-checks/node`): the one extra tsconfig path a service may carry.

## Error handling

A refusal answers `{ ok: false, code, status, envelope }`; the generated `answerTyped` throws `new APIError(code,
envelope.code, undefined, envelope)`. A non-refusal error propagates (Encore 500). A guard refusal or a missing actor is
the generic `request_refused`.

## Security and tenancy

The actor comes only from `getAuthData()` through the host's function; `answerTyped` reads no credential or tenant
header. The edge-signed tenant check, the anonymous rule, `credentials: "ignore"` and the guard order are kept from
`serveGuardedCall`. No user token is held (the credential was not verified by `CallAuthenticator`). Path parameters win
over the input.

## Testing strategy

- AC-001: `emit-encore-api.function.test.ts`, `emit-encore-http.function.test.ts`, the `typed-endpoints` golden.
- AC-002, AC-003, AC-004: `serve-typed-call.function.test.ts`.
- AC-005: the parity script on box 2 (`encore gen client` on both apps, `cmp`).
- AC-006: every existing golden fixture.
- AC-007: `serve-typed-call.function.test.ts`, `emit-encore-api.function.test.ts`, `emit-encore-http.function.test.ts`,
  the `typed-endpoints` golden and the Encore run on box 2 (`Cache-Control` of every answer).
- AC-008: `check-encore-endpoints.function.test.ts`.
- AC-010: `serve-typed-call.function.test.ts`, `emit-encore-http.function.test.ts`.
- AC-011: `parse-jsonc.function.test.ts`, `read-member-facts.function.test.ts`.
- AC-009: `check-encore-endpoints.function.test.ts`, `check-encore-service.function.test.ts`,
  `encore-prepare.command.test.ts`.
- Revert check: without the tenant check, the anonymous-actor check, the typed emitter, the stream refusal or the path
  merge, the matching tests fail (logged in the proof).

## Rollout

Minor changesets for `@stackra/contracts`, `@stackra/app`, `@stackra/gen` and `@stackra/repo-checks`; a patch for
`@stackra/cli`. Academorix opts in per service after the
release that carries this change.

## Delegation and risk plan

One session, one branch. HIGH risk: an adversarial security review before merge. Follow-ups in Window C: adopted
endpoint names, the multi-member Encore app.

## ADRs

ADR 0237 (Accepted; amendment note STA-2934), ADR 0437, ADR 0098, ADR 0209, ADR 0294, ADR 0295.

## Docs

ADR 0237 note, `packages/developer/gen/README.md`, `packages/developer/gen/__golden__/README.md`,
`packages/runtime/app/README.md`, three changesets.

## Complexity tracking

none
