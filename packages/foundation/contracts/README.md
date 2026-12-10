# @stackra/contracts

<!--
Stackra file contract:
Purpose: the package's reader guide: what @stackra/contracts exports (bases, enums, ports, types, `Duration`, the retry policy and `backoffDelay`, the config helpers) and how to use it.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0294; ADR 0295; ADR 0127 2026-10-24 note; owner D10 2026-10-28 (stackra-223: one RetryPolicy, backoffDelay and Duration).
-->

The leaf vocabulary of Stackra: the `Port` and `Enum` bases, actor and id types, `Duration`, the platform enums, the
core ports `Clock`, `Logger`, `IdentityResolver`, `PrincipalDirectory`, `HealthIndicator`, `KeyProvider`, `FieldCipher` and `Signer`, the manifest type and the four `stackra.config.ts` helpers.

**Tier:** `tier:lib` (`packages/foundation/contracts`), entry `.` only, no workspace dependency. Every other Stackra
package may import it; it imports nothing.

## What is here

| Symbol                                                                                                                                    | Kind      | Use                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| `Port`                                                                                                                                    | kind base | `abstract class X extends Port`: a contract a driver implements; its token                                |
| `Enum`                                                                                                                                    | kind base | `export const X = Enum.of({...})` plus `export type X = Enum.Value<typeof X>`                             |
| `Risk`                                                                                                                                    | enum      | the one risk scale, `L0` to `L4`: the level of a permission (`Risk.L2`)                                   |
| `Permission`                                                                                                                              | value     | `Permission.L0` to `L4`, with `.system()` and `.restricted()`: one static of a `<Model>Permissions` class |
| `Duration`                                                                                                                                | value     | `Duration.minutes(10)` is `"PT10M"`; `parse`, `toMilliseconds`                                            |
| `ActorKind`, `ApiArea`, `DataClassification`, `HttpMethod`, `Realm`, `SortDirection`, `Target`, `Tone`, `MigrationRunner`, `HealthStatus` | enums     | the platform's closed sets                                                                                |
| `AssuranceLevel`, `MeterKind`, `Rounding`                                                                                                 | enums     | step-up levels; usage meter kinds; the one rounding vocabulary (money, support)                           |
| `RetryPolicy`, `Backoff`, `Jitter`, `RetryOn`, `backoffDelay(policy, attempt)`                                                            | retry     | the one retry shape and backoff formula (stackra-223)                                                     |
| `Bulkhead`, `BulkheadOptions`                                                                                                             | value     | at most `limit` calls at once, `queue` more waiting `maxWaitMs`; `enter()` gives a release or turns away  |
| `CircuitBreaker`, `CircuitBreakerOptions`, `CircuitTicket`, `CircuitState`                                                                | value     | opens after failures in a row, refuses for a cooldown, half opens for trial calls (STA-1467)              |
| `Clock`, `Logger`, `IdentityResolver`, `PrincipalDirectory`                                                                               | ports     | inject by type; drivers live in container, logger and identity                                            |
| `HealthIndicator`, `KeyProvider`, `FieldCipher`, `Signer`                                                                                 | ports     | a probed dependency; data keys; seal and open a field; sign; drivers below                                |
| `Actor`, `PublicId<P>`, `Branded<T, B>`, `Email`, `Url`, `Json`, `VerifiedPrincipal`, `HealthReport`, `DataKey`                           | types     | the caller, ids and value types the shape compiler knows                                                  |
| `GeoPoint`                                                                                                                                | type      | the one latitude and longitude (rules geo facts, shipping, geocoding)                                     |
| `CatalogueRow`                                                                                                                            | type      | one stored catalogue row (entitlements plans, pricing lists, offers, cards)                               |
| `LocalizedText`                                                                                                                           | type      | one string per BCP 47 locale (experience block props, brand-kit names)                                    |
| `DATA_CLASSIFICATION_EFFECTS`, `DATA_CLASS_EFFECT_RANKS`, `DataClassEffects`, `loosenedEffects`, `strictestEffects`                       | data      | the effects of each classification and their strictness (ADR 0540)                                        |
| `brand<B>()`                                                                                                                              | function  | the one constructor of a branded type                                                                     |
| `capabilityGuard<M>()`                                                                                                                    | function  | the one capability-gateway guard (payments, shipping): narrows to a port                                  |
| `mintPublicId(prefix, time?)`                                                                                                             | function  | the one public-id minter (UUIDv7, ADR 0135)                                                               |
| `REQUEST_ID_HEADER`, `LEGACY_REQUEST_ID_HEADERS`, `requestIdOf(headers)`                                                                  | request   | the one request id header `x-request-id`; the old name read until 0.39.0                                  |
| `TelemetryContext`, `withTelemetryContext`, `currentTelemetryContext`, `TraceIds`                                                         | context   | the ids of the running work (correlation, trace, span, tenant, actor) across `await`                      |
| `StackraManifest`                                                                                                                         | type      | reading a committed `stackra.manifest.json`                                                               |
| `defineApp`, `defineService`, `definePackage`, `defineWorker`                                                                             | functions | the one call in a member's `stackra.config.ts`                                                            |

`Duration.parse` also reads the short form (`"200ms"`, `"30s"`, `"6h"`, `"1d"`), which replaced the integrations
`Interval` string. A retrying package keeps its own `base` and `max` defaults as a frozen constant and passes them to
`backoffDelay`; the curve is capped at `max` before the jitter (`Jitter.Equal` keeps the upper half, `Jitter.Added`
adds up to half again).

`Bulkhead` and `CircuitBreaker` are the two in-memory guards a caller puts around a dependency (STA-1467). Neither
throws while running: `bulkhead.enter(signal?)` resolves with a release function or `undefined` (turned away, or the
caller's signal aborted, which also takes a waiter out of the queue at once), and
`breaker.admit(now)` returns a `CircuitTicket` or `undefined` (open, with `retryAfterMs(now)` saying how long), so the
caller raises its own refusal. The server `createApp` of `@stackra/app` sheds load with a `Bulkhead`; the managed client
of `@stackra/integrations` keeps a `CircuitBreaker` (and, when asked, a `Bulkhead`) per provider origin.

```ts
const ticket = breaker.admit(clock.now().getTime());
if (ticket === undefined)
  throw ProviderUnavailableError.create({ provider, retryAfterMs: breaker.retryAfterMs(clock.now().getTime()) });
const answer = await send().catch((error: unknown) => {
  ticket.fail(clock.now().getTime());
  throw error;
});
ticket.succeed();
```

## Data classification and principals

`DataClassification` has six codes: `personal`, `financial`, `health`, `pseudonymous`, `regulated` (identifiers a
regulator issues or governs, such as a tax registration number or a national id) and `credential` (a provider secret:
an OAuth token, a client secret, an API key; encrypted, never exported, skipped by erasure, always access-logged, ADR 0494). `IdentityResolver#principalOf`
returns the verified address, verified phone, locale and time zone of a principal; `PrincipalDirectory#supervisorOf`
returns who a principal reports to in a scope, or `null`.

Each code is a built-in data class: `DATA_CLASSIFICATION_EFFECTS[code]` holds its eight effects (`ai`, `support`,
`search`, `export`, `encrypt`, `erasure`, `retention`, `mask`, typed `DataClassEffects`), the one table @stackra/model,
@stackra/privacy and gen read (ADR 0540). `DATA_CLASS_EFFECT_RANKS` orders each effect's codes loosest first;
`loosenedEffects(candidate, floor)` names the effects a class loosens and `strictestEffects(a, b)` takes the stricter code
of each. Both answer at the moment of use, so no caller stores them.
The canonical JSON of a value and its hash are `canonicalJson` and `canonicalHash` of `@stackra/support`, not here.

## Enums

```ts
import { Enum, Tone } from "@stackra/contracts";

export const LoyaltyTier = Enum.of({
  Bronze: ["bronze", { tone: Tone.Default, multiplier: 100 }],
  Gold: ["gold", { tone: Tone.Warning, multiplier: 200 }],
});
export type LoyaltyTier = Enum.Value<typeof LoyaltyTier>;

LoyaltyTier.Gold; // "gold": a plain code, compared with ===
Enum.values(LoyaltyTier); // ["bronze", "gold"], in source order
Enum.meta(LoyaltyTier, LoyaltyTier.Gold).multiplier; // 200
```

Codes are snake_case house values. `HttpMethod` keeps HTTP's own upper-case tokens, because they are the tool's.

## Ports

```ts
import { Port } from "@stackra/contracts";

export abstract class LoyaltyMembers extends Port {
  abstract isMember(principalId: MemberId): Promise<boolean>;
}
```

The class is the token. Gen derives its key (`loyalty_kit.LoyaltyMembers`) and prints the wiring; nothing reads
metadata at runtime.

## Drivers that ship here

This package sits below `@stackra/container`, so these are plain subclasses of their ports, listed as candidates in a
host's wiring like any driver:

- `AesGcmFieldCipherDriver`: AES-256-GCM over a `KeyProvider`, `v1.<keyId>.<iv>.<ciphertext>`, the context as
  additional data, so a value opens only where it was sealed and a rotated key still opens old rows.
- `MemoryKeyProviderDriver`: data keys handed to it in process.
- `AwsKmsKeyProviderDriver`: one tenant's data keys, stored wrapped and unwrapped by AWS KMS bound to the tenant and key
  id (`wrapScopeKey` makes a new one); the KMS key is the environment's managed key or the tenant's own ARN. The host
  passes the SDK's `KMS` client (any `AwsKmsApi`); this package takes no SDK dependency.
- `SubjectKeyProviderDriver`: a key per data subject, HKDF-derived from the tenant's key and the subject's own salt;
  destroying the salt crypto-shreds that subject only.
- `MemorySignerDriver`, `AwsKmsSignerDriver`: the `Signer` port (ES256); KMS signs digests so the private key never
  leaves it. `verifySignature` checks a signature offline against a `SignerPublicKey`.
- `NoopTracerDriver`: the default `Tracer`; `continueTrace` only runs the work and `traceparent()` is `undefined`. The
  OTLP tracer is `OtlpTracerDriver` in `@stackra/logger`. `Tracer.continueTrace(carrier, work)` joins an inbound W3C
  trace (`TraceCarrier`: `traceparent`, `tracestate` and the request id, read when the first span starts),
  `Tracer.traceparent()` names the current span for an outbound call (`traceContext` in `@stackra/transport`), and
  `Tracer.current()` names it for a log line or an error report. A request's one correlation id travels in
  `x-request-id` and rides in the `TelemetryContext`, so the logger and the error reporters add it, the trace, the
  span, the tenant and the actor to every line and report (ADR 0147, amendment of 2026-12-09).
- Trace context across async hops (ADR 0147, amendment of 2026-12-09 (b)): a `MessageTrace` (`traceparent`,
  `tracestate`, `correlationId`) rides every queue message, job, outbox row and event. A producer stamps it with
  `currentMessageTrace()`; a consumer reads it with `messageTraceOf(message)` (from any envelope shape, malformed fields
  dropped) and runs with `continueMessageTrace(tracer, trace, { destination }, work)`: under the producer's correlation
  id, in a `process <destination>` span that `Tracer.continueTrace(carrier, work, { kind: "consumer" })` makes a consumer
  span linked to the producer's. `runCronFiring(tracer, name, work)` runs a cron firing under a fresh `run_` id in its
  root span `cron <name>`.
- `NoopMetricsDriver`: the default `Metrics` (counter, histogram, gauge; synchronous, never throws, attributes are ids
  and codes). A histogram may advise its unit and bucket bounds (`HistogramOptions`). `HTTP_SERVER_DURATION` names the
  stable HTTP server histogram (`http.server.request.duration`, seconds, the semantic-convention bounds) that the
  server runtime records and the service-level objectives read. The OTLP driver is `OtlpMetricsDriver` in `@stackra/logger`. Operations metrics only: usage metering
  that bills is `MeterKind` (ADR 0216).

## Member definitions

```ts
// services/commerce/stackra.config.ts
import { ApiArea, defineService, MigrationRunner } from "@stackra/contracts";

export default defineService({
  area: ApiArea.App,
  migrations: { runner: MigrationRunner.Auto },
});
```

The helpers return their argument: gen reads it from the syntax tree, and the types catch a wrong option in the
editor. The tool sections of `defineApp` (`ios`, `expo`, `pwa`, `electron`, …) stay open until gen ships their shapes.

## Decisions

ADR 0294 (kinds, enums, ports), ADR 0295 (`stackra.config.ts`), ADR 0098 (the actor), ADR 0135 (public ids), ADR 0303
(the five tones), ADR 0159 (the migration runner), and the 2026-10-24 note on ADR 0127, which puts `Port`, `Enum`, the
`define*` helpers, `MigrationRunner` and the one `Tone` here.
