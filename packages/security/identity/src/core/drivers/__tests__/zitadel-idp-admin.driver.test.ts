/**
 * Stackra file contract:
 * Purpose: unit tests of `ZitadelIdpAdminDriver`: it refuses to start without a URL and token; each operation sends the
 *          right method, path, organisation header, bearer token and body (v2 users and sessions, management machine
 *          users, secrets and login policy, the OAuth device endpoints); a 409 is `IdpUserExistsError`, a 5xx, a 429 or a
 *          network failure `IdpAdminUnavailableError`, another 4xx an `Error` with no body; ending a gone session
 *          succeeds; ending a user's sessions searches and deletes each; listing them pages the search and keeps
 *          id, times and the device's description only; a device poll maps the RFC 8628 errors; a
 *          user's authentication methods come back as unique `amr` codes; a policy is added with the default's settings,
 *          factors and providers carried over, updated when ZITADEL answers it without `isDefault`, and not sent when
 *          its rules already hold; its providers and second factors are brought to exactly the listed ones, in an order
 *          where a failed addition never leaves a second factor forced with none offered or every sign-in method off
 *          (additions first, the tightening rules after, removals last; a relaxed rule goes first), and read back with
 *          them (a missing flag read as off); a user is created with and found by its `stackra_user_id` metadata, and an email's Stackra id is read from
 *          its one user's metadata (none on no user or no metadata, an error on two users);
 *          passkey sign-in and registration send the v2 session and passkey calls, unwrap `publicKey` (sign-in keeps
 *          only the challenge, relying party and user verification), answer an unknown login a decoy that never
 *          verifies, and turn a refusal or an unknown user into `UnauthenticatedError`, while a 403 stays an `Error`.
 *          A call ZITADEL never answers is given up at `timeoutSeconds` (`outboundFetch`, ADR 0260 amendment 2026-12-09).
 * Boundary: test only; a scripted global fetch records each request (one `Request`, as `outboundFetch` sends it) and
 *           answers from a queue; the timeout runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; RFC 8628; ADR 0410 (STA-834); STA-1264; STA-1263; STA-1538; STA-1543; STA-1580;
 *                     STA-1586; STA-2817; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { isRefusal, UnauthenticatedError } from "@stackra/errors";
import { SecretStore } from "@stackra/config/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError } from "@stackra/transport";
import { vi } from "vitest";

import { IdpAdminConfig } from "#config/idp-admin.config";
import { DeviceTokenStatus, IdpSecondFactor } from "#contracts/index";
import { ZitadelIdpAdminDriver } from "#core/drivers/zitadel-idp-admin.driver";
import { IdpAdminUnavailableError } from "#core/errors/idp-admin-unavailable.error";
import { IdpUserExistsError } from "#core/errors/idp-user-exists.error";

/** One recorded request. */
interface Sent {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: string | undefined;
}

/** A fetch that answers from `answers` in order and records every request. */
function scripted(answers: readonly (readonly [number, object | string] | Error)[]) {
  const sent: Sent[] = [];
  let next = 0;
  // `outboundFetch` sends one `Request`: its URL, method, headers (lower-case names) and body as text are recorded.
  const fetcher = (async (request: Request) => {
    sent.push({
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers),
      body: request.body === null ? undefined : await request.text(),
    });
    const answer = answers[next++];
    if (answer === undefined) throw new Error("no scripted answer left");
    if (answer instanceof Error) throw answer;
    const [status, body] = answer;
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { fetcher, sent };
}

/** Stubs a global `fetch` that never answers and rejects, as the platform does, once its signal aborts; counts sends. */
function stubHangingFetch(): { readonly sent: () => number } {
  let sent = 0;
  vi.stubGlobal(
    "fetch",
    (request: Request) =>
      new Promise<Response>((_resolve, reject) => {
        sent += 1;
        request.signal.addEventListener("abort", () => reject(request.signal.reason), {
          once: true,
        });
      }),
  );
  return { sent: () => sent };
}

/** Holds the admin token, a `@Secret` the config reads from the store only. */
class AdminTokenSecrets extends SecretStore {
  get(name: string): string | undefined {
    return name === "IDENTITY_IDP_ADMIN_TOKEN" ? "pat_1" : undefined;
  }
}

/** The driver over `answers`, against https://id.acme.example. */
function driverWith(answers: readonly (readonly [number, object | string] | Error)[]) {
  const config = buildConfig(IdpAdminConfig, {
    values: { url: "https://id.acme.example/" },
    secrets: new AdminTokenSecrets(),
  });
  const { fetcher, sent } = scripted(answers);
  vi.stubGlobal("fetch", fetcher);
  return { idp: new ZitadelIdpAdminDriver(config), sent };
}

describe(ZitadelIdpAdminDriver, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refuses to start without a URL and a token", () => {
    expect(() => new ZitadelIdpAdminDriver(buildConfig(IdpAdminConfig))).toThrow(TypeError);
  });

  it("creates a human user through the v2 user service", async () => {
    const { idp, sent } = driverWith([[201, { userId: "u_1" }]]);
    const userId = await idp.createUser({
      organizationId: "org_1",
      username: "rana",
      givenName: "Rana",
      familyName: "Haddad",
      email: "rana@acme.example",
      emailVerified: true,
    });
    expect(userId).toBe("u_1");
    expect(sent[0]).toMatchObject({
      url: "https://id.acme.example/v2/users/human",
      method: "POST",
      headers: { authorization: "Bearer pat_1", "content-type": "application/json" },
    });
    expect(JSON.parse(sent[0]?.body ?? "")).toEqual({
      username: "rana",
      organization: { orgId: "org_1" },
      profile: { givenName: "Rana", familyName: "Haddad" },
      email: { email: "rana@acme.example", isVerified: true },
    });
  });

  it("creates a machine user and its secret in the organisation", async () => {
    const { idp, sent } = driverWith([
      [200, { userId: "m_1" }],
      [200, { clientId: "till_7", clientSecret: "s3cret" }],
    ]);
    expect(
      await idp.createMachineUser({ organizationId: "org_1", username: "till_7", name: "Till 7" }),
    ).toEqual({ userId: "m_1", clientId: "till_7", clientSecret: "s3cret" });
    expect(sent.map((request) => [request.method, request.url])).toEqual([
      ["POST", "https://id.acme.example/management/v1/users/machine"],
      ["PUT", "https://id.acme.example/management/v1/users/m_1/secret"],
    ]);
    expect(sent.every((request) => request.headers["x-zitadel-orgid"] === "org_1")).toBe(true);
  });

  it("maps 409, 5xx, 429, a network failure and other 4xx", async () => {
    const input = {
      organizationId: "org_1",
      username: "r",
      givenName: "R",
      familyName: "H",
      email: "r@a.example",
    };
    await expect(driverWith([[409, {}]]).idp.createUser(input)).rejects.toBeInstanceOf(
      IdpUserExistsError,
    );
    await expect(driverWith([[503, {}]]).idp.createUser(input)).rejects.toBeInstanceOf(
      IdpAdminUnavailableError,
    );
    await expect(driverWith([[429, {}]]).idp.removeUser("u_1")).rejects.toBeInstanceOf(
      IdpAdminUnavailableError,
    );
    const offline = driverWith([new TypeError("fetch failed")]).idp;
    await expect(offline.removeUser("u_1")).rejects.toBeInstanceOf(IdpAdminUnavailableError);
    const forbidden = driverWith([[403, { message: "secret detail" }]]).idp;
    await expect(forbidden.deactivateUser("u_1")).rejects.toThrow(
      "ZITADEL answered 403 to POST /v2/users/u_1/deactivate",
    );
  });

  it("ends a gone session quietly, and every session of a user", async () => {
    await expect(driverWith([[404, {}]]).idp.endSession("s_gone")).resolves.toBeUndefined();
    const { idp, sent } = driverWith([
      [200, { sessions: [{ id: "s_1" }, { id: "s_2" }] }],
      [200, {}],
      [200, {}],
    ]);
    expect(await idp.endSessions("u_1")).toBe(2);
    expect(JSON.parse(sent[0]?.body ?? "")).toMatchObject({
      queries: [{ userIdQuery: { id: "u_1" } }],
    });
    expect(sent.slice(1).map((request) => [request.method, request.url])).toEqual([
      ["DELETE", "https://id.acme.example/v2/sessions/s_1"],
      ["DELETE", "https://id.acme.example/v2/sessions/s_2"],
    ]);
  });

  it("lists a user's sessions page by page with their times and device", async () => {
    const full = Array.from({ length: 100 }, (_, index) => ({
      id: `s_${index}`,
      creationDate: "2026-10-29T08:00:00Z",
      changeDate: "2026-10-29T09:00:00Z",
    }));
    const { idp, sent } = driverWith([
      [200, { sessions: full }],
      [
        200,
        {
          sessions: [
            {
              id: "s_last",
              creationDate: "2026-10-28T08:00:00Z",
              userAgent: { description: "Safari on iOS", ip: "203.0.113.9" },
            },
            { creationDate: "2026-10-28T08:00:00Z" },
          ],
        },
      ],
    ]);
    const sessions = await idp.listSessions("u_1");
    expect(sessions).toHaveLength(101);
    expect(sessions[0]).toEqual({
      sessionId: "s_0",
      createdAt: "2026-10-29T08:00:00Z",
      lastActiveAt: "2026-10-29T09:00:00Z",
    });
    expect(sessions[100]).toEqual({
      sessionId: "s_last",
      createdAt: "2026-10-28T08:00:00Z",
      lastActiveAt: "2026-10-28T08:00:00Z",
      userAgent: "Safari on iOS",
    });
    expect(sent.map((request) => [request.method, request.url])).toEqual([
      ["POST", "https://id.acme.example/v2/sessions/search"],
      ["POST", "https://id.acme.example/v2/sessions/search"],
    ]);
    expect(JSON.parse(sent[1]?.body ?? "")).toEqual({
      query: { offset: 100, limit: 100 },
      queries: [{ userIdQuery: { id: "u_1" } }],
    });
  });

  it("runs the device flow over the OAuth endpoints", async () => {
    const { idp, sent } = driverWith([
      [
        200,
        {
          device_code: "dc_1",
          user_code: "ABCD-EFGH",
          verification_uri: "https://id.acme.example/device",
          expires_in: 300,
        },
      ],
      [400, { error: "authorization_pending" }],
      [200, { access_token: "at_1", refresh_token: "rt_1", expires_in: 3600 }],
      [400, { error: "invalid_client" }],
    ]);
    expect(await idp.startDeviceAuthorization("till", ["openid", "offline_access"])).toEqual({
      deviceCode: "dc_1",
      userCode: "ABCD-EFGH",
      verificationUri: "https://id.acme.example/device",
      expiresIn: 300,
      interval: 5,
    });
    expect(sent[0]?.headers["content-type"]).toBe("application/x-www-form-urlencoded");
    expect(sent[0]?.body).toBe("client_id=till&scope=openid+offline_access");
    expect(await idp.pollDeviceToken("till", "dc_1")).toEqual({
      status: DeviceTokenStatus.Pending,
    });
    expect(await idp.pollDeviceToken("till", "dc_1")).toEqual({
      status: DeviceTokenStatus.Issued,
      accessToken: "at_1",
      refreshToken: "rt_1",
      expiresIn: 3600,
    });
    await expect(idp.pollDeviceToken("till", "dc_1")).rejects.toThrow("invalid_client");
  });

  it("adds the login policy while the organisation uses the default, and updates it after", async () => {
    const policy = {
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: true,
      forceMfa: true,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: true,
    };
    const added = driverWith([
      [
        200,
        {
          policy: {
            isDefault: true,
            details: { sequence: "1" },
            allowUsernamePassword: true,
            passwordCheckLifetime: "240h0m0s",
            allowDomainDiscovery: true,
            secondFactors: ["SECOND_FACTOR_TYPE_OTP"],
            multiFactors: ["MULTI_FACTOR_TYPE_U2F_WITH_VERIFICATION"],
          },
        },
      ],
      [200, { result: [{ idpId: "idp_nafath" }] }],
      [200, {}],
      [200, { result: [] }],
      [200, {}],
      [200, {}],
    ]);
    await added.idp.setLoginPolicy("org_1", policy);
    expect(
      added.sent.map(
        (request) => `${request.method} ${request.url.replace("https://id.acme.example", "")}`,
      ),
    ).toEqual([
      "GET /management/v1/policies/login",
      "POST /management/v1/policies/login/idps/_search",
      "POST /management/v1/policies/login",
      "POST /management/v1/policies/login/idps/_search",
      "POST /management/v1/policies/login/idps",
      "PUT /management/v1/policies/login",
    ]);
    // The default's settings, factors and providers are carried into the organisation's own policy, never reset, and
    // the add does not force a second factor the default did not: that waits until the providers are linked.
    expect(JSON.parse(added.sent[2]?.body ?? "")).toEqual({
      passwordCheckLifetime: "240h0m0s",
      allowDomainDiscovery: true,
      secondFactors: ["SECOND_FACTOR_TYPE_OTP"],
      multiFactors: ["MULTI_FACTOR_TYPE_U2F_WITH_VERIFICATION"],
      idps: [{ idpId: "idp_nafath", ownerType: "IDP_OWNER_TYPE_SYSTEM" }],
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: true,
      forceMfa: false,
      forceMfaLocalOnly: false,
      passwordlessType: "PASSWORDLESS_TYPE_NOT_ALLOWED",
      hidePasswordReset: false,
      ignoreUnknownUsernames: true,
    });
    // A provider the add did not link (a ZITADEL that drops `idps`) is linked before the rules tighten.
    expect(JSON.parse(added.sent[4]?.body ?? "")).toEqual({
      idpId: "idp_nafath",
      ownerType: "IDP_OWNER_TYPE_SYSTEM",
    });
    expect(JSON.parse(added.sent[5]?.body ?? "")).toMatchObject({
      passwordCheckLifetime: "240h0m0s",
      forceMfa: true,
    });
    const updated = driverWith([
      [200, { policy: { isDefault: false, passwordCheckLifetime: "240h0m0s" } }],
      [200, {}],
    ]);
    await updated.idp.setLoginPolicy("org_1", policy);
    expect(updated.sent.map((request) => request.method)).toEqual(["GET", "PUT"]);
    expect(updated.sent[1]?.headers["x-zitadel-orgid"]).toBe("org_1");
    expect(JSON.parse(updated.sent[1]?.body ?? "")).toMatchObject({
      passwordCheckLifetime: "240h0m0s",
      forceMfa: true,
    });
  });

  it("sends no update when the organisation's own policy already has the rules", async () => {
    // ZITADEL refuses an unchanged update (Errors.Org.LoginPolicy.NotChanged) and leaves false flags out.
    const { idp, sent } = driverWith([
      [
        200,
        { policy: { allowUsernamePassword: true, forceMfa: true, ignoreUnknownUsernames: true } },
      ],
    ]);
    await idp.setLoginPolicy("org_1", {
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: false,
      forceMfa: true,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: true,
    });
    expect(sent.map((request) => request.method)).toEqual(["GET"]);
  });

  it("forces a second factor on external sign-ins too when the policy in force forces it on local ones only", async () => {
    // ZITADEL's forceMfaLocalOnly exempts users who sign in through an external provider from forceMfa.
    const { idp, sent } = driverWith([
      [
        200,
        {
          policy: {
            allowUsernamePassword: true,
            forceMfa: true,
            forceMfaLocalOnly: true,
            ignoreUnknownUsernames: true,
            passwordCheckLifetime: "240h0m0s",
          },
        },
      ],
      [200, {}],
    ]);
    await idp.setLoginPolicy("org_1", {
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: false,
      forceMfa: true,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: true,
    });
    expect(sent.map((request) => request.method)).toEqual(["GET", "PUT"]);
    expect(JSON.parse(sent[1]?.body ?? "")).toMatchObject({
      passwordCheckLifetime: "240h0m0s",
      forceMfa: true,
      forceMfaLocalOnly: false,
    });
  });

  it("keeps a second factor forced on local sign-ins only until the added factors are offered, then forces it on all", async () => {
    const { idp, sent } = driverWith([
      [200, { policy: { allowUsernamePassword: true, forceMfa: true, forceMfaLocalOnly: true } }],
      [200, { result: ["SECOND_FACTOR_TYPE_OTP"] }],
      [200, {}],
      [200, {}],
    ]);
    await idp.setLoginPolicy("org_1", {
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: false,
      forceMfa: true,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: false,
      secondFactors: [IdpSecondFactor.Totp, IdpSecondFactor.U2f],
    });
    expect(
      sent.map(
        (request) => `${request.method} ${request.url.replace("https://id.acme.example", "")}`,
      ),
    ).toEqual([
      "GET /management/v1/policies/login",
      "POST /management/v1/policies/login/second_factors/_search",
      "POST /management/v1/policies/login/second_factors",
      "PUT /management/v1/policies/login",
    ]);
    expect(JSON.parse(sent[3]?.body ?? "")).toMatchObject({
      forceMfa: true,
      forceMfaLocalOnly: false,
    });
  });

  it("updates an organisation's own policy that ZITADEL answers without isDefault", async () => {
    // ZITADEL drops a false flag from its JSON: an organisation's own policy has no `isDefault` at all.
    const { idp, sent } = driverWith([
      [200, { policy: { forceMfa: true, allowUsernamePassword: true } }],
      [200, {}],
    ]);
    await idp.setLoginPolicy("org_1", {
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: false,
      forceMfa: false,
      allowPasswordless: true,
      hidePasswordReset: false,
      ignoreUnknownUsernames: true,
    });
    expect(sent.map((request) => request.method)).toEqual(["GET", "PUT"]);
  });

  /** The first install creates the target and answers its key once; a redeploy updates it and answers none. */
  it("installs the claims action as a target with its preuserinfo and preaccesstoken executions", async () => {
    const endpoint = "https://id.acme.example/api/identity/claims";
    const first = driverWith([
      [200, { result: [] }],
      [200, { id: "tgt_1", signingKey: "key_1" }],
      [200, {}],
      [200, {}],
    ]);
    expect(await first.idp.installClaimsAction({ endpoint })).toEqual({
      targetId: "tgt_1",
      signingKey: "key_1",
    });
    expect(
      first.sent.map((request) => `${request.method} ${new URL(request.url).pathname}`),
    ).toEqual([
      "POST /v2/actions/targets/search",
      "POST /v2/actions/targets",
      "PUT /v2/actions/executions",
      "PUT /v2/actions/executions",
    ]);
    expect(JSON.parse(first.sent[1]?.body ?? "")).toEqual({
      name: "stackra-claims",
      endpoint,
      timeout: "10s",
      restCall: { interruptOnError: true },
    });
    expect(first.sent.slice(2).map((request) => JSON.parse(request.body ?? ""))).toEqual([
      { condition: { function: { name: "preuserinfo" } }, targets: ["tgt_1"] },
      { condition: { function: { name: "preaccesstoken" } }, targets: ["tgt_1"] },
    ]);

    const again = driverWith([
      [200, { result: [{ id: "tgt_1" }] }],
      [200, {}],
      [200, {}],
      [200, {}],
    ]);
    expect(await again.idp.installClaimsAction({ endpoint, timeoutSeconds: 5 })).toEqual({
      targetId: "tgt_1",
    });
    expect(new URL(again.sent[1]?.url ?? "").pathname).toBe("/v2/actions/targets/tgt_1");
    expect(JSON.parse(again.sent[1]?.body ?? "")).toMatchObject({ endpoint, timeout: "5s" });
  });

  it("lists a user's authentication methods as unique amr codes", async () => {
    const { idp, sent } = driverWith([
      [
        200,
        {
          authMethodTypes: [
            "AUTHENTICATION_METHOD_TYPE_PASSWORD",
            "AUTHENTICATION_METHOD_TYPE_TOTP",
            "AUTHENTICATION_METHOD_TYPE_OTP_EMAIL",
            "AUTHENTICATION_METHOD_TYPE_U2F",
            "AUTHENTICATION_METHOD_TYPE_SOMETHING_NEW",
          ],
        },
      ],
      [200, {}],
    ]);
    expect(await idp.listAuthMethods("u 1")).toEqual(["pwd", "otp", "hwk"]);
    expect(sent[0]).toMatchObject({
      url: "https://id.acme.example/v2/users/u%201/authentication_methods",
      method: "GET",
    });
    expect(await idp.listAuthMethods("u_2")).toEqual([]);
  });

  it("brings the policy's providers and second factors to exactly the listed ones", async () => {
    const { idp, sent } = driverWith([
      [200, { policy: { isDefault: false } }],
      [200, { result: [{ idpId: "idp_old" }, { idpId: "idp_keep" }] }],
      [200, { result: ["SECOND_FACTOR_TYPE_OTP", "SECOND_FACTOR_TYPE_OTP_SMS"] }],
      [200, {}],
      [200, {}],
      [200, {}],
      [200, {}],
      [404, {}],
    ]);
    await idp.setLoginPolicy("org_1", {
      allowUsernamePassword: true,
      allowRegister: true,
      allowExternalIdp: true,
      forceMfa: false,
      allowPasswordless: true,
      hidePasswordReset: false,
      ignoreUnknownUsernames: true,
      externalProviderIds: ["idp_keep", "idp_new"],
      secondFactors: [IdpSecondFactor.Totp, IdpSecondFactor.U2f],
    });
    expect(
      sent.map(
        (request) => `${request.method} ${request.url.replace("https://id.acme.example", "")}`,
      ),
    ).toEqual([
      "GET /management/v1/policies/login",
      "POST /management/v1/policies/login/idps/_search",
      "POST /management/v1/policies/login/second_factors/_search",
      "PUT /management/v1/policies/login",
      "POST /management/v1/policies/login/second_factors",
      "POST /management/v1/policies/login/idps",
      "DELETE /management/v1/policies/login/second_factors/SECOND_FACTOR_TYPE_OTP_SMS",
      "DELETE /management/v1/policies/login/idps/idp_old",
    ]);
    expect(JSON.parse(sent[4]?.body ?? "")).toEqual({ type: "SECOND_FACTOR_TYPE_U2F" });
    expect(JSON.parse(sent[5]?.body ?? "")).toEqual({
      idpId: "idp_new",
      ownerType: "IDP_OWNER_TYPE_SYSTEM",
    });
    expect(sent.every((request) => request.headers["x-zitadel-orgid"] === "org_1")).toBe(true);
  });

  it("leaves providers and second factors alone when the policy does not list them", async () => {
    const { idp, sent } = driverWith([
      [200, { policy: { allowUsernamePassword: true } }],
      [200, {}],
    ]);
    await idp.setLoginPolicy("org_1", {
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: false,
      forceMfa: true,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: true,
    });
    expect(sent).toHaveLength(2);
  });

  it("adds a second factor before it forces one, and a failed add leaves nothing forced", async () => {
    const rules = {
      allowUsernamePassword: true,
      allowRegister: true,
      allowExternalIdp: false,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: false,
    };
    const forced = { ...rules, forceMfa: true, secondFactors: [IdpSecondFactor.Totp] };
    const answered = { policy: { isDefault: false, allowUsernamePassword: true } };
    const ok = driverWith([
      [200, answered],
      [200, { result: [] }],
      [200, {}],
      [200, {}],
      [200, {}],
    ]);
    await ok.idp.setLoginPolicy("org_1", forced);
    expect(
      ok.sent.map(
        (request) => `${request.method} ${request.url.replace("https://id.acme.example", "")}`,
      ),
    ).toEqual([
      "GET /management/v1/policies/login",
      "POST /management/v1/policies/login/second_factors/_search",
      "PUT /management/v1/policies/login",
      "POST /management/v1/policies/login/second_factors",
      "PUT /management/v1/policies/login",
    ]);
    expect(JSON.parse(ok.sent[2]?.body ?? "")).toMatchObject({
      allowRegister: true,
      forceMfa: false,
    });
    expect(JSON.parse(ok.sent[4]?.body ?? "")).toMatchObject({ forceMfa: true });
    // The factor add fails (retryable): the organisation is left with MFA not forced, never forced with none offered.
    const failed = driverWith([
      [200, answered],
      [200, { result: [] }],
      [200, {}],
      [503, {}],
    ]);
    await expect(failed.idp.setLoginPolicy("org_1", forced)).rejects.toBeInstanceOf(
      IdpAdminUnavailableError,
    );
    expect(failed.sent).toHaveLength(4);
    expect(failed.sent.some((request) => request.body?.includes('"forceMfa":true') === true)).toBe(
      false,
    );
  });

  it("links a provider before it turns the other sign-in methods off, and a failed link leaves them on", async () => {
    const externalOnly = {
      allowUsernamePassword: false,
      allowRegister: false,
      allowExternalIdp: true,
      forceMfa: false,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: false,
      externalProviderIds: ["idp_nafath"],
    };
    const answered = {
      policy: { allowUsernamePassword: true, passwordlessType: "PASSWORDLESS_TYPE_ALLOWED" },
    };
    const ok = driverWith([
      [200, answered],
      [200, { result: [] }],
      [200, {}],
      [200, {}],
      [200, {}],
    ]);
    await ok.idp.setLoginPolicy("org_1", externalOnly);
    expect(ok.sent.map((request) => request.method)).toEqual(["GET", "POST", "PUT", "POST", "PUT"]);
    expect(JSON.parse(ok.sent[2]?.body ?? "")).toMatchObject({
      allowUsernamePassword: true,
      allowExternalIdp: true,
      passwordlessType: "PASSWORDLESS_TYPE_ALLOWED",
    });
    expect(ok.sent[3]?.url).toBe("https://id.acme.example/management/v1/policies/login/idps");
    expect(JSON.parse(ok.sent[4]?.body ?? "")).toMatchObject({
      allowUsernamePassword: false,
      passwordlessType: "PASSWORDLESS_TYPE_NOT_ALLOWED",
    });
    // The link fails: passwords and passkeys still work, so the administrator can sign back in and retry.
    const failed = driverWith([
      [200, answered],
      [200, { result: [] }],
      [200, {}],
      [503, {}],
    ]);
    await expect(failed.idp.setLoginPolicy("org_1", externalOnly)).rejects.toBeInstanceOf(
      IdpAdminUnavailableError,
    );
    expect(failed.sent).toHaveLength(4);
    expect(
      failed.sent.some(
        (request) => request.body?.includes('"allowUsernamePassword":false') === true,
      ),
    ).toBe(false);
  });

  it("relaxes the rules before it removes a second factor", async () => {
    const { idp, sent } = driverWith([
      [200, { policy: { allowUsernamePassword: true, forceMfa: true } }],
      [200, { result: ["SECOND_FACTOR_TYPE_OTP"] }],
      [200, {}],
      [200, {}],
    ]);
    await idp.setLoginPolicy("org_1", {
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: false,
      forceMfa: false,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: false,
      secondFactors: [],
    });
    expect(
      sent.map(
        (request) => `${request.method} ${request.url.replace("https://id.acme.example", "")}`,
      ),
    ).toEqual([
      "GET /management/v1/policies/login",
      "POST /management/v1/policies/login/second_factors/_search",
      "PUT /management/v1/policies/login",
      "DELETE /management/v1/policies/login/second_factors/SECOND_FACTOR_TYPE_OTP",
    ]);
    expect(JSON.parse(sent[2]?.body ?? "")).toMatchObject({ forceMfa: false });
  });

  it("reads the policy in force with the providers and second factors it offers", async () => {
    const { idp, sent } = driverWith([
      [
        200,
        {
          policy: {
            allowUsernamePassword: true,
            forceMfa: true,
            passwordlessType: "PASSWORDLESS_TYPE_ALLOWED",
            ignoreUnknownUsernames: true,
            isDefault: true,
          },
        },
      ],
      [
        200,
        { result: ["SECOND_FACTOR_TYPE_U2F", "SECOND_FACTOR_TYPE_OTP", "SECOND_FACTOR_TYPE_NEW"] },
      ],
      [200, { result: [{ idpId: "idp_nafath" }, { idpName: "no id" }] }],
    ]);
    expect(await idp.getLoginPolicy("org_1")).toEqual({
      allowUsernamePassword: true,
      allowRegister: false,
      allowExternalIdp: false,
      forceMfa: true,
      allowPasswordless: true,
      hidePasswordReset: false,
      ignoreUnknownUsernames: true,
      externalProviderIds: ["idp_nafath"],
      secondFactors: [IdpSecondFactor.Totp, IdpSecondFactor.U2f],
    });
    expect(
      sent.map(
        (request) => `${request.method} ${request.url.replace("https://id.acme.example", "")}`,
      ),
    ).toEqual([
      "GET /management/v1/policies/login",
      "POST /management/v1/policies/login/second_factors/_search",
      "POST /management/v1/policies/login/idps/_search",
    ]);
    expect(sent.every((request) => request.headers["x-zitadel-orgid"] === "org_1")).toBe(true);
  });

  it("reads a second factor forced on local sign-ins only as not forced", async () => {
    const { idp } = driverWith([
      [200, { policy: { forceMfa: true, forceMfaLocalOnly: true } }],
      [200, {}],
      [200, {}],
    ]);
    expect(await idp.getLoginPolicy("org_1")).toMatchObject({ forceMfa: false });
  });

  it("reads every page of the providers the login policy offers", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({ idpId: `idp_${index}` }));
    const { idp, sent } = driverWith([
      [200, { policy: {} }],
      [200, {}],
      [200, { result: firstPage }],
      [200, { result: [{ idpId: "idp_nafath" }] }],
    ]);
    const policy = await idp.getLoginPolicy("org_1");
    expect(policy.externalProviderIds).toHaveLength(101);
    expect(policy.externalProviderIds?.at(-1)).toBe("idp_nafath");
    expect(sent.slice(2).map((request) => JSON.parse(request.body ?? "").query)).toEqual([
      { offset: 0, limit: 100 },
      { offset: 100, limit: 100 },
    ]);
  });

  it("reads a policy answered without flags or lists as all off and empty", async () => {
    const { idp } = driverWith([
      [200, {}],
      [200, {}],
      [200, {}],
    ]);
    expect(await idp.getLoginPolicy("org_1")).toEqual({
      allowUsernamePassword: false,
      allowRegister: false,
      allowExternalIdp: false,
      forceMfa: false,
      allowPasswordless: false,
      hidePasswordReset: false,
      ignoreUnknownUsernames: false,
      externalProviderIds: [],
      secondFactors: [],
    });
  });

  it("refuses a policy read the provider cannot answer as unavailable", async () => {
    const { idp } = driverWith([[503, {}]]);
    await expect(idp.getLoginPolicy("org_1")).rejects.toBeInstanceOf(IdpAdminUnavailableError);
  });

  it("creates a user with and finds it by its stackra_user_id metadata", async () => {
    const { idp, sent } = driverWith([
      [201, { userId: "u_1" }],
      [200, { result: [{ userId: "u_1" }] }],
      [200, { result: [] }],
    ]);
    await idp.createUser({
      organizationId: "org_1",
      username: "rana",
      givenName: "Rana",
      familyName: "Haddad",
      email: "rana@acme.example",
      stackraUserId: "usr_1",
    });
    expect(JSON.parse(sent[0]?.body ?? "").metadata).toEqual([
      { key: "stackra_user_id", value: btoa("usr_1") },
    ]);
    expect(await idp.findUserId("usr_1")).toBe("u_1");
    expect(sent[1]?.url).toBe("https://id.acme.example/v2/users");
    expect(JSON.parse(sent[1]?.body ?? "").queries[0].andQuery.queries).toEqual([
      { metadataKeyFilter: { key: "stackra_user_id", method: "TEXT_FILTER_METHOD_EQUALS" } },
      { metadataValueFilter: { value: btoa("usr_1"), method: "BYTE_FILTER_METHOD_EQUALS" } },
    ]);
    expect(await idp.findUserId("usr_2")).toBeUndefined();
  });

  it("finds an email's Stackra id through the v2 user search and the user's metadata", async () => {
    const { idp, sent } = driverWith([
      [200, { result: [{ userId: "u_1" }] }],
      [200, { metadata: { key: "stackra_user_id", value: btoa("usr_1") } }],
      [200, { result: [] }],
      [200, { result: [{ userId: "u_2" }] }],
      [404, { message: "not found" }],
      [200, { result: [{ userId: "u_1" }, { userId: "u_2" }] }],
    ]);
    expect(await idp.findStackraUserId("rana@acme.example")).toBe("usr_1");
    expect(JSON.parse(sent[0]?.body ?? "").queries).toEqual([
      {
        emailQuery: {
          emailAddress: "rana@acme.example",
          method: "TEXT_QUERY_METHOD_EQUALS_IGNORE_CASE",
        },
      },
    ]);
    expect(sent[1]?.method).toBe("GET");
    expect(sent[1]?.url).toBe(
      "https://id.acme.example/management/v1/users/u_1/metadata/stackra_user_id",
    );
    expect(await idp.findStackraUserId("nobody@acme.example")).toBeUndefined();
    expect(await idp.findStackraUserId("sami@acme.example")).toBeUndefined();
    await expect(idp.findStackraUserId("shared@acme.example")).rejects.toThrow(Error);
  });

  it("signs in with a passkey through a v2 session and its webAuthN check", async () => {
    const options = { challenge: "ch", rpId: "id.acme.example", userVerification: "required" };
    const publicKey = {
      ...options,
      timeout: 60_000,
      allowCredentials: [{ id: "cred_1", type: "public-key" }],
    };
    const credential = {
      id: "c",
      rawId: "c",
      type: "public-key",
      response: { signature: "s" },
    } as const;
    const { idp, sent } = driverWith([
      [
        201,
        {
          sessionId: "s_1",
          sessionToken: "t_0",
          challenges: { webAuthN: { publicKeyCredentialRequestOptions: { publicKey } } },
        },
      ],
      [200, { sessionToken: "t_1" }],
      [400, { message: "invalid assertion" }],
    ]);
    expect(await idp.startPasskeySignIn("rana@acme.example")).toEqual({
      sessionId: "s_1",
      options,
    });
    expect(JSON.parse(sent[0]?.body ?? "")).toEqual({
      checks: { user: { loginName: "rana@acme.example" } },
      challenges: {
        webAuthN: {
          domain: "id.acme.example",
          userVerificationRequirement: "USER_VERIFICATION_REQUIREMENT_REQUIRED",
        },
      },
    });
    expect(await idp.finishPasskeySignIn("s_1", credential)).toEqual({
      sessionId: "s_1",
      sessionToken: "t_1",
    });
    expect([sent[1]?.method, sent[1]?.url]).toEqual([
      "PATCH",
      "https://id.acme.example/v2/sessions/s_1",
    ]);
    expect(JSON.parse(sent[1]?.body ?? "")).toEqual({
      checks: { webAuthN: { credentialAssertionData: credential } },
    });
    await expect(idp.finishPasskeySignIn("s_1", credential)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it("answers an unknown login a decoy of the same shape that never verifies", async () => {
    const credential = { id: "c", rawId: "c", type: "public-key", response: {} } as const;
    const { idp, sent } = driverWith([
      [404, { message: "not found" }],
      [404, { message: "not found" }],
    ]);
    const decoy = await idp.startPasskeySignIn("nobody");
    expect(decoy.sessionId).toMatch(/^\d{18}$/);
    expect(Object.keys(decoy.options).sort()).toEqual(["challenge", "rpId", "userVerification"]);
    expect(decoy.options).toMatchObject({ rpId: "id.acme.example", userVerification: "required" });
    expect(sent[0]?.url).toBe("https://id.acme.example/v2/sessions");
    await expect(idp.finishPasskeySignIn(decoy.sessionId, credential)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it("treats a 403 on a passkey call as a bug, not a refusal", async () => {
    const credential = { id: "c", rawId: "c", type: "public-key", response: {} } as const;
    const calls = [
      (idp: ZitadelIdpAdminDriver) => idp.startPasskeySignIn("rana@acme.example"),
      (idp: ZitadelIdpAdminDriver) => idp.finishPasskeySignIn("s_1", credential),
      (idp: ZitadelIdpAdminDriver) => idp.startPasskeyRegistration("u_1"),
      (idp: ZitadelIdpAdminDriver) => idp.finishPasskeyRegistration("u_1", "pk_1", credential, "a"),
    ];
    for (const run of calls) {
      const failure = await run(driverWith([[403, { message: "missing permission" }]]).idp).then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(UnauthenticatedError);
      expect((failure as Error).message).toMatch(/^ZITADEL answered 403 to /);
    }
  });

  it("refuses a passkey registration for an unknown user", async () => {
    const { idp } = driverWith([[404, { message: "not found" }]]);
    await expect(idp.startPasskeyRegistration("u_9")).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("registers a passkey through the v2 user passkey endpoints", async () => {
    const publicKey = { challenge: "ch", rp: { id: "id.acme.example", name: "Acme" } };
    const credential = { id: "c", rawId: "c", type: "public-key", response: {} } as const;
    const { idp, sent } = driverWith([
      [201, { passkeyId: "pk_1", publicKeyCredentialCreationOptions: { publicKey } }],
      [200, {}],
    ]);
    expect(await idp.startPasskeyRegistration("u_1")).toEqual({
      passkeyId: "pk_1",
      options: publicKey,
    });
    expect(JSON.parse(sent[0]?.body ?? "")).toEqual({
      domain: "id.acme.example",
      authenticator: "PASSKEY_AUTHENTICATOR_PLATFORM",
    });
    await idp.finishPasskeyRegistration("u_1", "pk_1", credential, "iPhone");
    expect(sent[1]?.url).toBe("https://id.acme.example/v2/users/u_1/passkeys/pk_1");
    expect(JSON.parse(sent[1]?.body ?? "")).toEqual({
      publicKeyCredential: credential,
      passkeyName: "iPhone",
    });
  });

  it("gives up a call ZITADEL never answers at the configured timeout, as IdpAdminUnavailableError", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const hanging = stubHangingFetch();
      const config = buildConfig(IdpAdminConfig, {
        values: { url: "https://id.acme.example/", timeoutSeconds: 3 },
        secrets: new AdminTokenSecrets(),
      });
      const refused = new ZitadelIdpAdminDriver(config)
        .deactivateUser("u_1")
        .catch((error: unknown) => error);
      let settled = false;
      void refused.then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(2999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const error = await refused;
      expect(error).toBeInstanceOf(IdpAdminUnavailableError);
      expect(isRefusal((error as Error).cause, RequestTimedOutError)).toBe(true);
      expect(hanging.sent()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
