# Implementation Plan: typed endpoints answer 401 to a presented credential that verified nobody, as raw mode

**Spec**: `.agents/specs/sta-2947-typed-bad-credential-401/spec.md` · **Linear**: STA-2947 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2947-typed-bad-credential-401/spec.md`

## Summary

`serveTypedCall` gains one branch after the API-key refusal: when the call does not ignore credentials, has no
signed-in actor and presented a credential (an `Authorization` or `Stackra-On-Behalf-Of` header, or any auth data), it
answers the generic 401 before the anonymous branch. Nothing in gen changes: `answerTyped` already copies Encore's
request headers and hands over the auth data.

## Technical Context

- **Language**: TypeScript (ESM), Node 24
- **Members**: `packages/runtime/app`
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022)
- **Storage**: none
- **Runtime target**: node

## Constitution Check

| Law                                   | Result | Note                                                    |
| ------------------------------------- | ------ | ------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | no new import                                           |
| Secrets (ADR 0009)                    | PASS   | no credential read, logged or echoed; only its presence |
| Security                              | PASS   | fail closed, as raw mode                                |
| HTTP and events                       | PASS   | the existing generic 401 envelope                       |
| Tenancy                               | PASS   | unchanged                                               |
| Delegation                            | PASS   | one session, one branch                                 |
| Not built yet (ADR 0011)              | PASS   | nothing added                                           |
| Test placement (ADR 0022)             | PASS   | tests beside the changed file                           |
| Versions and catalogs                 | PASS   | no dependency added                                     |
| Deploy modes (ADR 0076)               | PASS   | same everywhere                                         |
| Licence tier (ADR 0077)               | PASS   | free                                                    |
| Docs and ADRs                         | PASS   | README row, changeset                                   |

## Deploy modes

| Mode       | Behaviour |
| ---------- | --------- |
| SaaS       | same      |
| On-prem    | same      |
| Air-gapped | same      |

## Correctness properties

- **P-001**: for every typed call that does not ignore credentials and presents a credential, `execute` runs only with a signed-in actor; otherwise the answer is the generic 401 — Validates: FR-001, FR-002
- **P-002**: for every typed call that presents no credential and lists the anonymous actor, `execute` runs with a new anonymous visitor — Validates: FR-003

## Architecture overview

The generated `answerTyped` → `serveTypedCall`: guards → key refusal → signed-in actor (tenant check) → **presented
credential with no signed-in actor: 401** → anonymous visitor → 401.

## Components and responsibilities

- `serveTypedCall` (app server): the new refusal and `presentsCredential`.
- `TypedCallOptions.authData` (app server): its doc names the new read.

## Files and folders

```text
packages/runtime/app/
├── README.md
└── src/server/
    ├── functions/serve-typed-call.function.ts
    ├── functions/__tests__/serve-typed-call.function.test.ts
    └── types/typed-call-options.type.ts
```

## Data models and migrations

none

## Contracts

`serveTypedCall(options: TypedCallOptions): Promise<TypedCallAnswer>` is unchanged in shape; it refuses more calls.

## Error handling

The refusal is the existing generic 401 (`request_refused`, category `unauthenticated`), naming no check.

## Security and tenancy

Only the presence of a credential header is read, never its value. The order of checks is the raw mode's.

## Testing strategy

- AC-001, AC-002, AC-003: `serve-typed-call.function.test.ts`.
- Revert check: without the change, the bad-bearer, forwarded-token, undefined-actor and anonymous-actor tests fail.

## Rollout

A patch changeset for `@stackra/app`. Ships with the typed mode (PR #1210), which is opt-in.

## Delegation and risk plan

One session, one branch stacked on `figentra/sta-2934-typed-encore-endpoints`. HIGH area: reviewed with PR #1210.

## ADRs

ADR 0237 (STA-2934 note), ADR 0098, ADR 0209.

## Docs

`packages/runtime/app/README.md`, one changeset.

## Complexity tracking

none
