# Implementation Plan: the edge signs headers only for typed routes, with replay protection

**Spec**: `.agents/specs/sta-2946-edge-header-only-signing/spec.md` · **Linear**: STA-2946 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2946-edge-header-only-signing/spec.md`

## Summary

`signEdgeHeaders` fixes the header-only signed bytes beside `signEdgeRequest` (both through `hmacBase64Url`). The edge
Worker, with `EDGE_SIGN_TYPED_HEADERS=true`, adds `x-figentra-host` and `x-figentra-header-signature` under the same
request id and timestamp. `serveTypedCall` marks its request in `TYPED_EDGE_REQUESTS`; `EdgeHeaderGuard` checks a marked
request by the header-only signature when present, else by the body signature, with the same keys, age window and
nonce claim.

## Technical Context

- **Language**: TypeScript (ESM), Node 24 and Workers
- **Members**: `packages/runtime/app`, `workers/edge`
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022); Encore 1.58.8 in the stackra-demo container on box 2
- **Storage**: the existing `EdgeNonceStore`
- **Runtime target**: isomorphic (`signEdgeHeaders`), node (the guard), worker (the edge)

## Constitution Check

| Law                                   | Result | Note                                                                      |
| ------------------------------------- | ------ | ------------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | the Worker imports `@stackra/app` as before                               |
| Secrets (ADR 0009)                    | PASS   | the same signing keys; nothing logged                                     |
| Security                              | PASS   | typed mark by object identity only; same nonce and window; off by default |
| HTTP and events                       | PASS   | same 401 envelope                                                         |
| Tenancy                               | PASS   | tenant hint signed and trusted only after verification                    |
| Delegation                            | PASS   | one session, one branch                                                   |
| Not built yet (ADR 0011)              | PASS   | nothing new deployed                                                      |
| Test placement (ADR 0022)             | PASS   | tests beside each changed file                                            |
| Versions and catalogs                 | PASS   | no dependency added                                                       |
| Deploy modes (ADR 0076)               | PASS   | same everywhere                                                           |
| Licence tier (ADR 0077)               | PASS   | free                                                                      |
| Docs and ADRs                         | PASS   | ADR 0437 note, ADR 0237 sentence, READMEs, one changeset                  |

## Deploy modes

| Mode       | Behaviour                               |
| ---------- | --------------------------------------- |
| SaaS       | same; the Worker opts in by its setting |
| On-prem    | same                                    |
| Air-gapped | same                                    |

## Correctness properties

- **P-001**: for every header-only input, the MAC changes with any covered field or the secret and never equals the body MAC over the same fields — Validates: FR-001, FR-002
- **P-002**: for every request not marked typed, the header-only signature never lets it through — Validates: FR-005
- **P-003**: for every typed request, a forged, replayed, stale or host-less header-only signature is the one 401 and the call never runs — Validates: FR-004, FR-006
- **P-004**: for every Worker without the flag, neither new header is sent — Validates: FR-007
- **P-005**: for every call `serveTypedCall` serves, its request is marked typed before the guards run — Validates: FR-003

## Architecture overview

Worker: `handleRequest` → `signedHeaders` (+ `signEdgeHeaders` when on) → origin. API: generated `answerTyped` →
`serveTypedCall` (marks the request) → `EdgeHeaderGuard` (header-only or body signature) → the action pipeline.

## Components and responsibilities

- `signEdgeHeaders`, `hmacBase64Url`, `EdgeHeaderSignatureInput`, `EdgeHeader` (app core and contracts): the bytes.
- `TYPED_EDGE_REQUESTS`, `serveTypedCall`, `EdgeHeaderGuard` (app server): the check.
- `readSettings`, `EdgeSettings`, `signedHeaders`, `handleRequest` (workers/edge): the signing.

## Files and folders

```text
apps/docs/src/docs/adr/
├── 0237-generated-api-gateway-in-four-layers.mdx
└── 0437-the-edge-worker-its-kv-copy-and-the-server-checks.mdx
packages/runtime/app/
├── README.md
└── src/
    ├── contracts/enums/edge-header.enum.ts
    ├── contracts/types/edge-header-signature-input.type.ts
    ├── contracts/index.ts
    ├── core/functions/hmac-base64url.function.ts
    ├── core/functions/sign-edge-headers.function.ts
    ├── core/functions/sign-edge-request.function.ts
    ├── core/index.ts
    ├── server/constants/typed-edge-requests.constant.ts
    ├── server/functions/serve-typed-call.function.ts
    └── server/services/edge-header.guard.ts
workers/edge/
├── README.md
└── src/
    ├── http/handle-request.ts
    ├── http/signed-headers.ts
    ├── interfaces/edge-settings.interface.ts
    └── settings/read-settings.ts
```

## Data models and migrations

none

## Contracts

- `signEdgeHeaders(input: EdgeHeaderSignatureInput, secret: string): Promise<string>`.
- `EdgeHeaderSignatureInput = { scope: string | null; product; surface; realm; host; requestId; timestamp: number; method; path }`.
- `EdgeHeader.Host = "x-figentra-host"`, `EdgeHeader.HeaderSignature = "x-figentra-header-signature"`.

## Error handling

Every failure is `EdgeSignatureInvalidError` (401, `request_refused` on a typed call).

## Security and tenancy

The typed mark is a `WeakSet` keyed by the request object `serveTypedCall` received; no header can set it. The nonce is
claimed only after the signature verifies. The tenant is recorded only after verification and must be an `scp_` id.

## Testing strategy

- AC-001: `handle-request.test.ts` (Worker to guard), `edge-header.guard.test.ts`, `serve-typed-call.function.test.ts`,
  the Encore proof.
- AC-002, AC-003, AC-004: `edge-header.guard.test.ts`, `serve-typed-call.function.test.ts`, the Encore proof.
- AC-005: `edge-header.guard.test.ts`.
- AC-006: `handle-request.test.ts`, `read-settings.test.ts`.
- Revert check: without the typed mark in `serveTypedCall` or the header-only branch in the guard, the typed tests fail.

## Rollout

A minor changeset for `@stackra/app`. Set `EDGE_SIGN_TYPED_HEADERS=true` on the Worker only after every origin behind
it runs a `@stackra/app` with this change.

## Delegation and risk plan

One session, one branch (based on STA-2934's). HIGH risk: an adversarial security review before merge.

## ADRs

ADR 0437 (Proposed; note of 2026-11-30), ADR 0237 (STA-2934 note), ADR 0457.

## Docs

ADR 0437 note, ADR 0237 sentence, `packages/runtime/app/README.md`, `workers/edge/README.md`, one changeset.

## Complexity tracking

none
