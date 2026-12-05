/**
 * Stackra file contract:
 * Purpose: real signed access tokens for the served-scope integration test (STA-3274, review L3): an RS256 issuer key
 *          made here and published through a memory `JsonWebKeys`, a second "forger" key that is never published, the
 *          issuer's `BearerConfig`, and `userToken`, which signs a user token with identity's claims (`IDENTITY_CLAIMS`:
 *          the `usr_` id, the realm, the scope path and the memberships) for any issuer, audience or key, so a test can
 *          send a valid token, a forged claim, a token for another audience or one signed by an unknown key.
 * Boundary: test data only; the keys are throwaway Web Crypto pairs made at import, never written anywhere. Tokens
 *           go through the real `CallAuthenticator` and `verifyCallToken`, nothing here verifies anything.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0206 (decision 8: tokens verified by JWKS); ADR 0098 (the actor
 *                     from the verified credential).
 */
import { buildConfig } from "@stackra/config";
import type { Realm, ScopeRef } from "@stackra/contracts";
import { IDENTITY_CLAIMS } from "@stackra/identity";

import { BearerConfig } from "#config/bearer.config";
import { MemoryJsonWebKeysDriver } from "#server/drivers/memory-json-web-keys.driver";

/** The test issuer and the audience its tokens are for. */
export const ISSUER = "https://auth.example.test";
export const AUDIENCE = "notes-project";

/** The `BearerConfig` of a service that trusts the test issuer. */
export const ISSUER_CONFIG = buildConfig(BearerConfig, {
  values: { issuer: ISSUER, audience: AUDIENCE },
});

/** Base64url of bytes or of an object's JSON. */
const b64 = (value: Uint8Array | object): string =>
  btoa(
    String.fromCodePoint(
      ...(value instanceof Uint8Array ? value : new TextEncoder().encode(JSON.stringify(value))),
    ),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

/** A fresh RS256 key pair. */
const keyPair = (): Promise<CryptoKeyPair> =>
  crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );

/** The issuer's key, published as `k1`. */
const ISSUER_KEY = await keyPair();

/** A key nobody published, used under the same `kid` to forge a signature. */
const FORGER_KEY = await keyPair();

/** The issuer key's public half as a JWK, under `kid` `k1`. */
const ISSUER_JWK = { ...(await crypto.subtle.exportKey("jwk", ISSUER_KEY.publicKey)), kid: "k1" };

/** The issuer's published key set. */
export class IssuerKeys extends MemoryJsonWebKeysDriver {
  override keys = [ISSUER_JWK];
}

/** What `userToken` signs. */
export interface UserTokenOptions {
  /** The user's `usr_` id. */
  readonly userId: string;

  /** The user's realm. */
  readonly realm: Realm;

  /** The scope the token is issued for (its scope path claim); absent for a token that names none. */
  readonly scope?: ScopeRef;

  /** The memberships the token lists; by default the scope's, or none. */
  readonly memberships?: readonly ScopeRef[];

  /** The audience; the issuer's own by default. */
  readonly audience?: string;

  /** True to sign with the unpublished key under the published `kid`. */
  readonly forged?: boolean;
}

/** A signed user access token carrying identity's claims. */
export async function userToken(options: UserTokenOptions): Promise<string> {
  const memberships = options.memberships ?? (options.scope === undefined ? [] : [options.scope]);
  const claims = {
    iss: ISSUER,
    aud: options.audience ?? AUDIENCE,
    exp: Math.floor(Date.now() / 1000) + 300,
    sub: `subject-${options.userId}`,
    [IDENTITY_CLAIMS.userId]: options.userId,
    [IDENTITY_CLAIMS.realm]: options.realm,
    ...(options.scope === undefined ? {} : { [IDENTITY_CLAIMS.scopePath]: options.scope.path }),
    [IDENTITY_CLAIMS.memberships]: memberships.map((scope) => ({
      scopeId: scope.id,
      path: scope.path,
      name: scope.path,
      roles: ["note_writer"],
    })),
  };
  const signing = `${b64({ alg: "RS256", kid: "k1" })}.${b64(claims)}`;
  const key = options.forged === true ? FORGER_KEY.privateKey : ISSUER_KEY.privateKey;
  const mac = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(signing));
  return `${signing}.${b64(new Uint8Array(mac))}`;
}
