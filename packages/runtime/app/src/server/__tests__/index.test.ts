/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./server` entry: `createApp` (the template's service entries import it),
 *          the `Controller` kind, the `RequestGuard` extension point, `AppDrainingError`, `AppOverloadedError` (load
 *          shedding, STA-1467), `DrainTimeoutError` (what the drain deadline reports), `NotReadyError` (what a readiness
 *          round with a down check reports, STA-3274) and the edge-header guard
 *          with its key and nonce drivers (memory, `env`, `secrets`, `cache`) and refusal, the bearer-token guard with its config, key drivers, refusal and
 *          `VerifiedToken`, `CallAuthenticator` (the generated auth handler's check), `ServiceClientSessionDriver`
 *          (the tokens a service call sends), the origin and CSRF guards with
 *          their configuration and refusals,
 *          `apiCacheControl`, `corsHeaders`, the error answers (`answerRefusal`, `answerFailure`, `correlationIdOf`),
 *          `nodeBodyStream` (the adapter's request body), `providePlatformEnvironment`
 *          (STA-2844), `runningEnvironment` (the one reader a generated boot asks before it seeds under `stackra dev`,
 *          V7), the dev sign-in's `devIssuerKeys`, `devSignInUser`, `devSignInScope` and `verifyCallToken`, and the
 *          product API gateway's `answerGatewayAdmit` and `verifyGatewayMessage` (STA-3827) are exported, nothing else is, and
 *          `createApp` resolves to a `ServerApp` carrying its `ErrorReporter`.
 * Boundary: test only; imports the stand-in barrel through its `#server` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0295 (decision 8); ADR 0127 2026-10-24 note; ADR 0437.
 */
import type { ErrorReporter } from "@stackra/errors/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as server from "#server/index";
import type { ServerApp, ServerHandlers } from "#server/index";

describe("@stackra/app/server", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(server).sort()).toEqual([
      "AppDrainingError",
      "AppOverloadedError",
      "BearerConfig",
      "BearerTokenGuard",
      "BearerTokenInvalidError",
      "CacheEdgeNonceStoreDriver",
      "CallAuthenticator",
      "Controller",
      "CorsConfig",
      "CsrfConfig",
      "CsrfGuard",
      "CsrfTokenInvalidError",
      "DrainTimeoutError",
      "ENCORE_ERROR_CODES",
      "EdgeConfig",
      "EdgeHeaderGuard",
      "EdgeSignatureInvalidError",
      "EnvEdgeSigningKeysDriver",
      "HttpConfig",
      "MemoryEdgeNonceStoreDriver",
      "MemoryEdgeSigningKeysDriver",
      "MemoryJsonWebKeysDriver",
      "NotReadyError",
      "OidcJsonWebKeysDriver",
      "OriginGuard",
      "OriginNotAllowedError",
      "RequestGuard",
      "SCOPE_RESPONSE_HEADER",
      "SecretsEdgeSigningKeysDriver",
      "ServiceClientSessionDriver",
      "ServiceNotHostedError",
      "TYPED_KEY_FIELDS",
      "VerifiedToken",
      "VisitorConfig",
      "VisitorIdentityService",
      "answerFailure",
      "answerGatewayAdmit",
      "answerRefusal",
      "apiCacheControl",
      "checkHostedServices",
      "correlationIdOf",
      "corsHeaders",
      "createApp",
      "devIssuerKeys",
      "devSignInScope",
      "devSignInUser",
      "hostedServicesOf",
      "isHostedService",
      "nodeBodyStream",
      "providePlatformEnvironment",
      "resolveCallerScope",
      "runningEnvironment",
      "serveGuardedCall",
      "serveTypedCall",
      "servedCallOptions",
      "verifyCallToken",
      "verifyGatewayMessage",
    ]);
  });

  it("resolves createApp to a ServerApp", () => {
    expectTypeOf(server.createApp).returns.resolves.toEqualTypeOf<ServerApp>();
    expectTypeOf<ServerApp["handlers"]>().toEqualTypeOf<ServerHandlers>();
    expectTypeOf<ServerApp["reporter"]>().toEqualTypeOf<ErrorReporter>();
  });
});
