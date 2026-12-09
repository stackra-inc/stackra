/**
 * Stackra file contract:
 * Purpose: unit tests of `CallAuthenticator`, booted through `createApp` the way a host is: a valid user token is the
 *          user actor and a valid service account token the service actor of its principal, each with Encore's
 *          `userID`; with no `ServicePrincipals` driver bound, a user token still passes and every service token is
 *          refused (never a 500); a service bearer with a valid forwarded user token is that service acting for the
 *          user (`onBehalfOf`), in the user's tenant, and nothing it answers carries the forwarded token; no token, a
 *          non-bearer scheme, an expired token, a wrong audience, an unknown service subject, malformed claims and (with
 *          no key source bound, STA-2838) a malformed token are
 *          each one `BearerTokenInvalidError`, and so are an expired forward, a forward for another audience, a
 *          forwarded service token, a forward with no service bearer and a forward beside a user bearer; a forward for
 *          another scope than the principal's passes here, since only `CallIsolationDriver` reads the tree; no refusal carries a token; a key source that cannot reach the issuer
 *          throws its own error. The dev sign-in (STA-2795): under `stackra dev` (`STACKRA_DEV_ISSUER_KEYS` and the
 *          one environment reader answering `dev`) a minted dev token is its user actor, in its scope; with no dev
 *          keys a dev token is refused; and a process that carries the dev keys where the reader answers anything
 *          else (a test run, preview, staging, production, a production platform with no variable) never boots.
 *          Assurance (STA-3978): a user token's `amr` and `auth_time` become the call's assurance with the level the
 *          configured method map gives; a service acting for a user carries the forwarded token's; a service token's
 *          own claims never count, and a token naming neither claim carries none.
 * Boundary: test only; a real Web Crypto RS256 key pair, a host wiring with the memory key and principal drivers, and
 *           the bearer settings from the environment.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0209 (decision 3 and its 2026-11-07 amendment); ADR 0206 (decision 8);
 *                     ADR 0296 (amendment 2026-11-26); STA-2844.
 */
import { Module } from "@stackra/container";
import type { Wiring } from "@stackra/container";
import { ConfigInvalidError } from "@stackra/config";
import { ActorKind, AssuranceLevel, Realm } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { IDENTITY_CLAIMS, IdentityConfig, MemoryServicePrincipalsDriver } from "@stackra/identity";
import { ServicePrincipals } from "@stackra/identity/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BearerConfig } from "#config/bearer.config";
import { JsonWebKeys } from "#contracts/ports/json-web-keys.port";
import { createDevIssuerKey } from "#core/functions/create-dev-issuer-key.function";
import { mintDevToken } from "#core/functions/mint-dev-token.function";
import { MemoryJsonWebKeysDriver } from "#server/drivers/memory-json-web-keys.driver";
import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";
import { BearerTokenInvalidError } from "#server/errors/bearer-token-invalid.error";
import { createApp } from "#server/functions/create-app.function";
import { CallAuthenticator } from "#server/services/call-authenticator.service";
import type { CallAuthData } from "#server/types/call-auth-data.type";
import type { CallCredentials } from "#server/types/call-credentials.type";

const ISSUER = "https://auth.example.test";
const AUDIENCE = "project-1";
const USER_ID = "usr_01j9z3k4m5n6p7q8r9s0t1v2w3";
const SERVICE_ID = "svc_01j9z3k4m5n6p7q8r9s0t1v2w5";
const SERVICE_SCOPE_ID = "scp_01j9z3k4m5n6p7q8r9s0t1v2w6";
const MACHINE_SUBJECT = "312909075212468999";

const b64 = (value: Uint8Array | object): string =>
  btoa(
    String.fromCodePoint(
      ...(value instanceof Uint8Array ? value : new TextEncoder().encode(JSON.stringify(value))),
    ),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

const pair = await crypto.subtle.generateKey(
  {
    name: "RSASSA-PKCS1-v1_5",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: "SHA-256",
  },
  true,
  ["sign", "verify"],
);

/** An RS256 token under key `k1`. */
async function token(claims: Record<string, unknown>): Promise<string> {
  const signing = `${b64({ alg: "RS256", kid: "k1" })}.${b64(claims)}`;
  const mac = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    pair.privateKey,
    new TextEncoder().encode(signing),
  );
  return `${signing}.${b64(new Uint8Array(mac))}`;
}

const now = Math.floor(Date.now() / 1000);
const base = { iss: ISSUER, aud: AUDIENCE, exp: now + 300 };
const userClaims = {
  ...base,
  sub: "312909075212468632",
  [IDENTITY_CLAIMS.userId]: USER_ID,
  [IDENTITY_CLAIMS.realm]: Realm.Customer,
};
const serviceClaims = { ...base, sub: MACHINE_SUBJECT, client_id: "ship" };

/** A user's token issued for a scope: the service principal's tenant, or another one. */
const scopedUser = (scopeId: string) => ({
  ...userClaims,
  [IDENTITY_CLAIMS.scopePath]: "platform.acme",
  [IDENTITY_CLAIMS.memberships]: [
    { scopeId, path: "platform.acme", name: "Acme", roles: ["customer"] },
  ],
});
const OTHER_SCOPE_ID = "scp_01j9z3k4m5n6p7q8r9s0t1v2w7";

const publicKey = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };

/** The issuer's one key. */
class TestKeys extends MemoryJsonWebKeysDriver {
  override keys = [publicKey];
}

/** An issuer that cannot be reached. */
class UnreachableKeys extends MemoryJsonWebKeysDriver {
  override find(): Promise<JsonWebKey | null> {
    return Promise.reject(new Error("issuer unreachable"));
  }
}

/** The one service principal the host knows. */
class SeededPrincipals extends MemoryServicePrincipalsDriver {
  constructor() {
    super();
    this.seed({
      [MACHINE_SUBJECT]: { id: SERVICE_ID, key: "ship.shipping", scopeId: SERVICE_SCOPE_ID },
    });
  }
}

class ShopModule extends Module({}) {}

/**
 * Authenticates `credentials` in a host booted by `createApp`, its keys from `keys` and, unless `principals` is
 * false, its service principals from `SeededPrincipals`; with false, no `ServicePrincipals` driver is bound.
 */
async function authenticate(
  credentials: CallCredentials,
  {
    keys = TestKeys,
    principals = true,
  }: { keys?: typeof MemoryJsonWebKeysDriver | null; principals?: boolean } = {},
): Promise<CallAuthData> {
  vi.stubEnv("STACKRA_BEARER_ISSUER", ISSUER);
  vi.stubEnv("STACKRA_BEARER_AUDIENCE", AUDIENCE);
  const wiring: Wiring = {
    member: "shop",
    root: ShopModule,
    modules: { shop: { exports: [], dependsOn: [], type: ShopModule } },
    config: [
      { key: "app.bearer", provide: BearerConfig },
      { key: "identity", provide: IdentityConfig },
    ],
    drivers: [
      // null: no key source bound at all.
      ...(keys === null
        ? []
        : [
            { port: JsonWebKeys, key: "app.JsonWebKeys", candidates: { memory: async () => keys } },
          ]),
      ...(principals
        ? [
            {
              port: ServicePrincipals,
              key: "identity.ServicePrincipals",
              candidates: { memory: async () => SeededPrincipals },
            },
          ]
        : []),
    ],
  };
  const app = await createApp(ShopModule, { wiring });
  try {
    return await app.handlers.run((container) =>
      new CallAuthenticator(container).authenticate(credentials),
    );
  } finally {
    await app.close();
  }
}

/** Expects one refusal that names no part of the presented credentials. */
async function refuses(credentials: CallCredentials): Promise<void> {
  const refusal = await authenticate(credentials).then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(isRefusal(refusal, BearerTokenInvalidError)).toBe(true);
  const text = JSON.stringify(refusal) + String((refusal as Error).message);
  for (const value of Object.values(credentials))
    expect(text).not.toContain(String(value).replace(/^bearer /i, ""));
}

const bearer = async (claims: Record<string, unknown>) => `Bearer ${await token(claims)}`;

describe(CallAuthenticator, () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    PLATFORM_ENVIRONMENT_HOST.current = undefined;
  });

  it("authenticates a user token as its user actor", async () => {
    expect(await authenticate({ authorization: await bearer(userClaims) })).toEqual({
      userID: USER_ID,
      actor: { kind: ActorKind.User, id: USER_ID, realm: Realm.Customer },
    });
  });

  it("authenticates a service account token as its principal's service actor", async () => {
    expect(await authenticate({ authorization: await bearer(serviceClaims) })).toEqual({
      userID: SERVICE_ID,
      actor: { kind: ActorKind.Service, id: SERVICE_ID, scopeId: SERVICE_SCOPE_ID },
    });
  });

  it("refuses a call with no token", async () => {
    await refuses({});
  });

  it("refuses a non-bearer scheme", async () => {
    await refuses({ authorization: "Basic dTpw" });
  });

  it("refuses an expired token", async () => {
    await refuses({ authorization: await bearer({ ...userClaims, exp: now - 600 }) });
  });

  it("refuses a token for another audience", async () => {
    await refuses({ authorization: await bearer({ ...userClaims, aud: "project-2" }) });
  });

  it("refuses an unknown service subject", async () => {
    await refuses({ authorization: await bearer({ ...serviceClaims, sub: "312909075212460000" }) });
  });

  it("refuses a user token with malformed claims", async () => {
    await refuses({ authorization: await bearer({ ...userClaims, [IDENTITY_CLAIMS.realm]: 7 }) });
  });

  it("authenticates a service bearer with a forwarded user token as the service acting for the user", async () => {
    const forwarded = await token(scopedUser(SERVICE_SCOPE_ID));
    const answer = await authenticate({
      authorization: await bearer(serviceClaims),
      onBehalfOf: forwarded,
    });
    expect(answer).toEqual({
      userID: SERVICE_ID,
      actor: {
        kind: ActorKind.Service,
        id: SERVICE_ID,
        scopeId: SERVICE_SCOPE_ID,
        onBehalfOf: {
          kind: ActorKind.User,
          id: USER_ID,
          realm: Realm.Customer,
          scopeId: SERVICE_SCOPE_ID,
        },
      },
    });
    // only the derived user travels: nothing answered carries the forwarded token or a part of it
    const text = JSON.stringify(answer);
    for (const part of forwarded.split(".")) expect(text).not.toContain(part);
  });

  it("carries a user token's amr, auth_time and level as the call's assurance (STA-3978)", async () => {
    const answer = await authenticate({
      authorization: await bearer({ ...userClaims, amr: ["pwd", "otp"], auth_time: now - 60 }),
    });
    expect(answer.assurance).toEqual({
      amr: ["pwd", "otp"],
      authTime: new Date((now - 60) * 1000),
      level: AssuranceLevel.Aal2,
    });
  });

  it("carries the forwarded user's assurance for a service acting for them, never the service's (STA-3978)", async () => {
    const answer = await authenticate({
      authorization: await bearer({ ...serviceClaims, amr: ["hwk"], auth_time: now }),
      onBehalfOf: await token({
        ...scopedUser(SERVICE_SCOPE_ID),
        amr: ["pwd"],
        auth_time: now - 30,
      }),
    });
    expect(answer.assurance).toEqual({
      amr: ["pwd"],
      authTime: new Date((now - 30) * 1000),
      level: AssuranceLevel.Aal1,
    });
    // a service on its own carries none, whatever its token claims
    const alone = await authenticate({
      authorization: await bearer({ ...serviceClaims, amr: ["hwk"], auth_time: now }),
    });
    expect(alone.assurance).toBeUndefined();
  });

  it("refuses an expired forward, never extending it", async () => {
    await refuses({
      authorization: await bearer(serviceClaims),
      onBehalfOf: await token({ ...userClaims, exp: now - 600 }),
    });
  });

  it("refuses a forward for another audience than this product's project", async () => {
    await refuses({
      authorization: await bearer(serviceClaims),
      onBehalfOf: await token({ ...userClaims, aud: "project-2" }),
    });
  });

  it("leaves a forward for another scope than the principal's to CallIsolation, which reads the tree", async () => {
    // a branch of the principal's tenant has its own id, so only the scope tree can tell it from another tenant
    const answer = await authenticate({
      authorization: await bearer(serviceClaims),
      onBehalfOf: await token(scopedUser(OTHER_SCOPE_ID)),
    });
    expect(answer.actor).toMatchObject({
      scopeId: SERVICE_SCOPE_ID,
      onBehalfOf: { id: USER_ID, scopeId: OTHER_SCOPE_ID },
    });
  });

  it("refuses a forwarded service token", async () => {
    await refuses({
      authorization: await bearer(serviceClaims),
      onBehalfOf: await token(serviceClaims),
    });
  });

  it("refuses a forward with no service bearer", async () => {
    await refuses({ onBehalfOf: await token(userClaims) });
    await refuses({ authorization: "Basic dTpw", onBehalfOf: await token(userClaims) });
  });

  it("refuses a forward beside a user bearer", async () => {
    await refuses({
      authorization: await bearer(userClaims),
      onBehalfOf: await token(userClaims),
    });
  });

  it("with no ServicePrincipals driver bound, passes a user token and refuses every service token", async () => {
    expect(
      await authenticate({ authorization: await bearer(userClaims) }, { principals: false }),
    ).toMatchObject({ userID: USER_ID });
    const refusal = await authenticate(
      { authorization: await bearer(serviceClaims) },
      { principals: false },
    ).then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(isRefusal(refusal, BearerTokenInvalidError)).toBe(true);
  });

  it("refuses a malformed token as unauthenticated even with no key source bound (STA-2838)", async () => {
    // The generated Encore wiring suite probes every guarded route with this token and expects 401, never a 500.
    const refusal = await authenticate(
      { authorization: "Bearer wiring.not-a.token" },
      { keys: null },
    ).then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(isRefusal(refusal, BearerTokenInvalidError)).toBe(true);
  });

  it("lets an unreachable issuer fail as an outage, not a refusal", async () => {
    await expect(
      authenticate({ authorization: await bearer(userClaims) }, { keys: UnreachableKeys }),
    ).rejects.toThrow("issuer unreachable");
  });
});

describe("CallAuthenticator dev sign-in (STA-2795)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    PLATFORM_ENVIRONMENT_HOST.current = undefined;
  });

  const DEV_SCOPE_ID = "scp_01j9z3k4m5n6p7q8r9s0t1v2w8";

  /** A dev token for the staff user in Acme. */
  const devBearer = async (
    privateKey: Awaited<ReturnType<typeof createDevIssuerKey>>["privateKey"],
  ) =>
    `Bearer ${await mintDevToken(privateKey, {
      userId: USER_ID,
      realm: Realm.Staff,
      scopePath: "platform.acme",
      memberships: [
        { scopeId: DEV_SCOPE_ID, path: "platform.acme", name: "Acme", roles: ["owner"] },
      ],
    })}`;

  it("authenticates a dev token as its user, in its scope, under stackra dev", async () => {
    const key = await createDevIssuerKey();
    vi.stubEnv("STACKRA_DEV_ISSUER_KEYS", JSON.stringify({ keys: [key.publicKey] }));
    vi.stubEnv("STACKRA_ENVIRONMENT", "dev");
    expect(await authenticate({ authorization: await devBearer(key.privateKey) })).toEqual({
      userID: USER_ID,
      actor: { kind: ActorKind.User, id: USER_ID, realm: Realm.Staff, scopeId: DEV_SCOPE_ID },
    });
    // the configured issuer's tokens still pass beside it
    expect(await authenticate({ authorization: await bearer(userClaims) })).toMatchObject({
      userID: USER_ID,
    });
  });

  it("refuses a dev token where stackra dev set no dev keys", async () => {
    const key = await createDevIssuerKey();
    vi.stubEnv("STACKRA_ENVIRONMENT", "dev");
    await refuses({ authorization: await devBearer(key.privateKey) });
  });

  it("refuses a dev token signed by a key other than the one stackra dev set", async () => {
    const [key, other] = await Promise.all([createDevIssuerKey(), createDevIssuerKey()]);
    vi.stubEnv("STACKRA_DEV_ISSUER_KEYS", JSON.stringify({ keys: [key.publicKey] }));
    vi.stubEnv("STACKRA_ENVIRONMENT", "dev");
    await refuses({
      authorization: await devBearer({ ...other.privateKey, kid: key.privateKey.kid }),
    });
  });

  it.each([
    ["test", undefined],
    ["preview", undefined],
    ["staging", undefined],
    ["production", undefined],
    [undefined, { name: "acme-prod", type: "production", cloud: "aws" }],
  ] as const)(
    "never boots a process that carries the dev keys (STACKRA_ENVIRONMENT=%s, platform %o)",
    async (environment, platform) => {
      const key = await createDevIssuerKey();
      vi.stubEnv("STACKRA_DEV_ISSUER_KEYS", JSON.stringify({ keys: [key.publicKey] }));
      vi.stubEnv("STACKRA_ENVIRONMENT", environment);
      PLATFORM_ENVIRONMENT_HOST.current = platform;
      const failure = await authenticate({ authorization: await devBearer(key.privateKey) }).then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(failure).toBeInstanceOf(ConfigInvalidError);
      expect((failure as ConfigInvalidError).issues[0]?.path).toBe("STACKRA_DEV_ISSUER_KEYS");
    },
  );
});
