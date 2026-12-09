/**
 * Stackra file contract:
 * Purpose: `CallAuthenticator`, the authentication of one inbound API call: the `Authorization: Bearer` token verified
 *          by `verifyCallToken` under `BearerConfig` and the bound `JsonWebKeys` (or the dev issuer's keys, only when
 *          the one environment reader answers `dev`: STA-2795, STA-2844), then mapped to its `Actor` by
 *          @stackra/identity's `actorOf`: a user, or the service whose ZITADEL service account signed it (ADR 0209
 *          decision 3). A service that calls for a user also forwards the user's own access token in
 *          `Stackra-On-Behalf-Of`; the call is then that service with `onBehalfOf` the user (ADR 0209, amendment of
 *          2026-11-07). A bearer that is an API key (its kind's prefix, `stackra_sk_…`, `stackra_pk_…`) is verified by
 *          @stackra/identity's `ApiKeyVerifierService` instead: the call runs as the key's principal (`api_client`)
 *          with the key's call options (credential, origin, sandbox for a test key). It is the one place that reads
 *          `Authorization` and `Stackra-On-Behalf-Of`: the generated Encore `authHandler` (typed endpoints) and the
 *          raw-endpoint helper (STA-2577, after its guards) both call it.
 * Boundary: built per call over the call's container, like `ActionPipeline`, so no host binds it. `ServicePrincipals`
 *           is resolved only when the host binds a driver; with none, every service token is refused (401, never a
 *           500) and user tokens still pass. The forwarded token is verified like the bearer (same issuer, audience
 *           and leeway, never extended or refreshed), counts only beside a service bearer, must map to a user; whether a
 *           tenant-bound service may call for that user is `CallIsolationDriver`'s check through the scope tree. Only
 *           the derived user actor travels, never the token. Every failure is one `BearerTokenInvalidError` (`unauthenticated`) with
 *           no detail: no or a non-bearer header, a bad signature, expiry, issuer or audience on either token, an
 *           unknown service subject, malformed claims, a forward beside a user bearer, or a forwarded service token;
 *           for a key, any refusal of the verifier, a forwarded token beside a key (a key never acts for a user), or no
 *           bound `ApiKeyVerifierService` (every key refused). Never Anonymous. An issuer, principal or key store that
 *           cannot be reached throws
 *           its own error (an outage, not a bad token). The key source is resolved only once a token is well formed,
 *           so a malformed token is refused (401) even where no `JsonWebKeys` driver is bound (STA-2838). No token is
 *           ever logged or put in an error.
 *           A user's call carries the assurance of its token (`amr`, `auth_time` and the level @stackra/identity's
 *           `assuranceOf` derives under `IdentityConfig.assuranceByMethod`), and a service acting for a user carries
 *           the forwarded user token's, so `StepUpCheck` measures the person (STA-3978, ADR 0406 amendment of
 *           2026-12-09). It is read only from the verified claims, never from a header or input; a service, a key or a
 *           token that names neither claim carries none, which every step-up refuses.
 *           The Workers target builds it per call too (`answerWorkerCall`, ADR 0542): it reads the environment through
 *           `runningEnvironment`, which answers the value the isolate settled at boot, and Web Crypto only.
 * Runtime: node
 * Governing contract: ADR 0209 (decision 3 and its 2026-11-07 amendment, point 5: one auth handler); ADR 0206
 *                     (decision 8: tokens verified by JWKS; amendment of 2026-11-26: the dev issuer); ADR 0098 (the actor from the credential); ADR 0278 (as
 *                     amended: the gateway path, STA-2646 B3).
 */
import { type CallAssurance, CallOriginKind } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";
import { ActorKind } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { isRefusal, UnauthenticatedError } from "@stackra/errors";
import {
  actorOf,
  ApiKeyKind,
  assuranceOf,
  ApiKeyRejectedError,
  ApiKeyVerifierService,
  IdentityConfig,
  MemoryServicePrincipalsDriver,
  parseApiKey,
} from "@stackra/identity";
import { ApiKeyMode, ServicePrincipals } from "@stackra/identity/contracts";

import { BearerConfig } from "#config/bearer.config";
import { JsonWebKeys } from "#contracts/ports/json-web-keys.port";
import { BearerTokenInvalidError } from "#server/errors/bearer-token-invalid.error";
import { runningEnvironment } from "#server/functions/running-environment.function";
import { verifyCallToken } from "#server/functions/verify-call-token.function";
import type { CallAuthData } from "#server/types/call-auth-data.type";
import type { CallCredentials } from "#server/types/call-credentials.type";

/** `Bearer <token>`, any case of the scheme (RFC 7235). */
const BEARER = /^bearer +(\S+)$/i;

/**
 * Authenticates inbound calls.
 *
 * @example
 * // the generated stackra-encore/<member>/auth.ts
 * authHandler<AuthParams, CallAuthData>((params) =>
 *   app.handlers.run((container) => new CallAuthenticator(container).authenticate(params)),
 * );
 */
// oxlint-disable-next-line stackra/base-matches-suffix -- reason: built per call over the call's container, like ActionPipeline, never a container service
export class CallAuthenticator {
  /** The call's container. */
  private readonly container: Pick<Container, "get" | "has">;

  /**
   * @param container - the call's request container.
   */
  constructor(container: Pick<Container, "get" | "has">) {
    this.container = container;
  }

  /**
   * The verified caller of a call that presented `credentials`: the bearer's actor or, for a service bearer with a
   * forwarded user token, that service acting for the user; for an API key, its principal with the key's call options.
   *
   * @throws BearerTokenInvalidError when the call is not authenticated, for any reason.
   */
  async authenticate(credentials: CallCredentials): Promise<CallAuthData> {
    const bearer = BEARER.exec(credentials.authorization?.trim() ?? "")?.[1];
    if (bearer === undefined) throw BearerTokenInvalidError.create();
    if (this.isApiKey(bearer)) return this.keyCall(bearer, credentials);
    const { actor: caller, assurance } = await this.actorOfToken(bearer);
    if (credentials.onBehalfOf === undefined)
      return {
        userID: caller.id,
        actor: caller,
        // only a person's token speaks for a step-up; a service token's claims never do (STA-3978)
        ...(caller.kind === ActorKind.User && assurance !== undefined ? { assurance } : {}),
      };
    // A forwarded user token counts only beside a valid service token, and maps to a user only (ADR 0209, amendment of
    // 2026-11-07, conditions 1 and 2: same issuer, audience and leeway, never extended or refreshed).
    if (caller.kind !== ActorKind.Service) throw BearerTokenInvalidError.create();
    const forwarded = await this.actorOfToken(credentials.onBehalfOf.trim());
    const user = forwarded.actor;
    if (user.kind !== ActorKind.User) throw BearerTokenInvalidError.create();
    // Condition 3 (a service bound to a tenant calls only for a user of that tenant) needs the scope tree, where a
    // branch stands for its tenant: CallIsolationDriver owns it.
    // Only the derived user and its assurance travel, never the forwarded token (condition 4): a step-up the
    // service's call meets is the person's own, measured from their token (STA-3978).
    return {
      userID: caller.id,
      actor: { ...caller, onBehalfOf: user },
      ...(forwarded.assurance === undefined ? {} : { assurance: forwarded.assurance }),
    };
  }

  /** Whether `bearer` is an API key by its kind's prefix; with no bound verifier nothing is, so a key fails as a token. */
  private isApiKey(bearer: string): boolean {
    return (
      this.container.has(ApiKeyVerifierService) &&
      parseApiKey(bearer, this.container.get(IdentityConfig)) !== undefined
    );
  }

  /**
   * The call of a verified API key: its principal as an `api_client` actor in its tenant, with the key as the call's
   * credential and origin, in the sandbox for a test key.
   *
   * @throws BearerTokenInvalidError when the key is refused or a user token is forwarded beside it.
   */
  private async keyCall(key: string, credentials: CallCredentials): Promise<CallAuthData> {
    // a key is its own caller and never acts for a user, so a forwarded token beside it is refused (STA-2646 G5)
    if (credentials.onBehalfOf !== undefined) throw BearerTokenInvalidError.create();
    const verified = await this.container
      .get(ApiKeyVerifierService)
      .verify(key, credentials.origin ?? null)
      .catch((error: unknown) => {
        // the verifier's one refusal is a bad credential; a store outage stays an outage
        if (isRefusal(error, ApiKeyRejectedError)) throw BearerTokenInvalidError.create();
        throw error;
      });
    const { record } = verified;
    const actor: Actor = {
      kind: ActorKind.ApiClient,
      id: record.principal,
      ...(record.scopeId === undefined ? {} : { scopeId: record.scopeId }),
    };
    return {
      userID: actor.id,
      actor,
      call: {
        credential: {
          kind: "api_key",
          id: record.id,
          scopes: record.scopes,
          publishable: verified.kind === ApiKeyKind.Publishable,
          ...(record.versionPin === undefined ? {} : { versionPin: record.versionPin }),
        },
        origin: { kind: CallOriginKind.ApiKey, id: record.id },
        sandbox: verified.mode === ApiKeyMode.Test,
      },
    };
  }

  /**
   * The actor of a verified access token, with the assurance its claims carry (absent when they name neither `amr`
   * nor `auth_time`).
   *
   * @throws BearerTokenInvalidError when the token does not verify or maps to no actor.
   */
  private async actorOfToken(
    token: string,
  ): Promise<{ readonly actor: Actor; readonly assurance: CallAssurance | undefined }> {
    const claims = await verifyCallToken(
      token,
      this.container.get(BearerConfig),
      // Resolved only for a well-formed token: a malformed one is refused (401) even where no key source is bound,
      // never a 500 from the missing driver (STA-2838).
      { find: (kid) => this.container.get(JsonWebKeys).find(kid) },
      runningEnvironment(),
    );
    if (claims === undefined) throw BearerTokenInvalidError.create();
    // No bound driver knows no service: an empty store refuses every service token.
    const principals = this.container.has(ServicePrincipals)
      ? this.container.get(ServicePrincipals)
      : new MemoryServicePrincipalsDriver();
    try {
      return { actor: await actorOf(claims, principals), assurance: this.assuranceOf(claims) };
    } catch (error) {
      if (isRefusal(error, UnauthenticatedError)) throw BearerTokenInvalidError.create();
      throw error;
    }
  }

  /**
   * The assurance of verified `claims`: their authentication methods (`amr`, RFC 8176), when the person last
   * authenticated (`auth_time`) and the level the methods reach under `IdentityConfig.assuranceByMethod` (no level
   * where the host binds no identity configuration). Absent when the token names neither claim.
   */
  private assuranceOf(claims: Readonly<Record<string, unknown>>): CallAssurance | undefined {
    const amr = Array.isArray(claims.amr)
      ? claims.amr.filter((method): method is string => typeof method === "string")
      : [];
    if (amr.length === 0 && claims.auth_time === undefined) return undefined;
    const identity = this.container.has(IdentityConfig)
      ? this.container.get(IdentityConfig)
      : undefined;
    const derived = assuranceOf(claims, identity ?? { assuranceByMethod: {} });
    return { amr, authTime: derived.authenticatedAt, level: derived.level };
  }
}
