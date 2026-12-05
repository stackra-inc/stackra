<!--
Stackra file contract:
Purpose: the agent rules of @stackra/ai-gateways: where code goes, its entries and the package invariants.
Boundary: documentation only; the user-facing guide is README.md.
Runtime: none (Markdown)
Governing contract: ADR 0538 (decisions 29 and 30, amendment of 2026-12-05); ADR 0100; ADR 0156; ADR 0294; ADR 0295.
-->

# AGENTS — @stackra/ai-gateways

Model gateways as `@stackra/ai` `ModelProviderDriver`s, the provider-terms check and a per-provider circuit breaker.
Member at `packages/application/ai-gateways` (`tier:lib`), in the programming model v3 shape (ADR 0294, 0295).

## Where code goes

| You are writing…            | It goes in…                                         |
| --------------------------- | --------------------------------------------------- |
| Shared types and functions  | `src/core/{types,functions}/`                       |
| A gateway                   | `src/<gateway>/{types,functions,constants}/`        |
| A test                      | `__tests__/<name>.test.ts` beside it                |

## Entries

`.` (`src/core`), `./mock`, `./cloudflare` and `./remote-step`, each a stand-in barrel until gen writes the entry
barrels (STA-339). An entry imports only `./core` of this package, `@stackra/ai` types and `ai` types.

## Rules

- Each gateway is a `ModelProviderDriver` built by a `create*` function; add no port and no class driver.
- No SDK and no new dependency: `fetch` and Web Crypto. Tests use a mocked `fetch`; never the network.
- Never log a prompt, an answer, a token or a key; a failure is `gatewayFailure(<code>)`.
- Prices, provider terms, breaker numbers and the fallback order come from the caller's configuration.
- No `tenant` vocabulary (R-59); no `enum`, no `#private` fields, no parameter properties.

## PII

| Data               | Where                                  | Handling                                                             |
| ------------------ | -------------------------------------- | -------------------------------------------------------------------- |
| Prompt and answer  | passed to the provider and back        | Never stored or logged here; the provider's terms are checked first. |
| Usage              | `GatewayUsage` to the host's meter     | Counts and ids only.                                                 |
| Tokens and keys    | resolved by the host at call time      | Sent only in the auth or signature header; never logged.             |
