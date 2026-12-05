# @stackra/ai-gateways

Model gateways for the Stackra assistant kit, each a `ModelProviderDriver` of `@stackra/ai` (ADR 0538 decisions 29 and
30): a scripted mock, the Cloudflare AI Gateway over `fetch` with integer-cent metering (cut streams included), and a
remote step over signed HTTP. Beside them: the provider-terms check, which keeps a call away from a provider whose terms
do not fit it, and a per-provider circuit breaker with a fallback order.

**Tier:** `tier:lib` (`packages/application/ai-gateways`). Laid out in the programming model v3 (ADR 0294, 0295).

## Entry points

| Import                             | Holds                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `@stackra/ai-gateways`             | `checkProviderTerms`, `routesWithinTerms`, `createCircuitBreaker`, `createFallbackProvider` |
| `@stackra/ai-gateways/mock`        | `createMockGateway`: scripted answers, no network (tests, evals, demos)                    |
| `@stackra/ai-gateways/cloudflare`  | `createCloudflareGateway`, `costMicroCents`: the AI Gateway's compat endpoint over `fetch` |
| `@stackra/ai-gateways/remote-step` | `createRemoteStepGateway`, `createRemoteStepHandler`: a step run by a remote worker        |

## Use

```ts
import { createCircuitBreaker, createFallbackProvider, routesWithinTerms } from "@stackra/ai-gateways";
import { createCloudflareGateway } from "@stackra/ai-gateways/cloudflare";
import { createRemoteStepGateway } from "@stackra/ai-gateways/remote-step";

const cloudflare = createCloudflareGateway({ accountId, gateway, token: () => secrets.get("cf_ai"), prices, meter });
const remote = createRemoteStepGateway({ url, kid: "k1", key });
const breakers = new Map<string, ReturnType<typeof createCircuitBreaker>>();
const breakerOf = (provider: string) =>
  breakers.get(provider) ?? breakers.set(provider, createCircuitBreaker({ failures: 3, cooldownMs: 30_000, timeoutMs: 20_000 })).get(provider)!;
const assistant = createFallbackProvider({
  provider: "assistant",
  chain: [{ driver: cloudflare, model: "openai/gpt-4o-mini" }, { driver: remote, model: "local/llama" }],
  breakers: breakerOf,
  terms: providerTerms, // each call's facts come in providerOptions.stackra: dataClass, minor, zeroRetention
});
// Narrow the route table to providers whose terms fit the call before routeModel chooses.
const routes = routesWithinTerms(allRoutes, providerTerms, { region: "eu", zeroRetention: true, minor: false });
```

## Rules

- No provider driver lives in `@stackra/ai` (ADR 0100, 0156): gateways live here. No SDK: `fetch` and Web Crypto.
- Secrets are resolved by the host at call time (a token function, an imported `CryptoKey`); nothing here reads a
  key or logs one, and no prompt or answer text is ever logged. Refusals are codes.
- Prices, terms, breaker numbers and fallback order are configuration, never constants in a driver.

## Residency and billing

- The Cloudflare gateway's region only labels the usage: where the upstream provider behind the compat endpoint keeps
  data is what that provider's recorded terms say, so keep `ProviderTerms` accurate; `createFallbackProvider` drops
  every member whose terms do not fit the call before it calls anyone.
- Usage is in millionths of a cent (`costMicroCents`), exact; round only when you report or bill. A count the provider
  did not report is a conservative estimate (`estimateTokens`, safe for Arabic) and is marked `estimated`. Add the
  payer id (ADR 0538 decision 34) when you write the usage row.

## Data

Prompt and answer text pass through to the provider and back; nothing is stored. Usage records carry counts and ids
only.
