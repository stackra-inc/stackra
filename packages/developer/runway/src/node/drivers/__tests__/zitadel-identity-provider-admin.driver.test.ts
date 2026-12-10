/**
 * Stackra file contract:
 * Purpose: unit tests of `ZitadelIdentityProviderAdminDriver` (STA-3856): each call goes to the instance's API with the
 *          bootstrap token and, for the management API, the organisation header; a BFF is a confidential web app whose
 *          client secret is answered, a native app a PKCE app with none; finds answer `null` for none and refuse two;
 *          an existing instance member has its roles set; a token list with an unparsable date is refused; a target's
 *          key is replaced only when asked; the claims target is a `restCall` that fails the token, with the body
 *          `@stackra/identity`'s `installClaimsAction` sends, and its function executions call it (STA-4010); machine users go through `ZitadelServiceAccountsDriver`; a missing token
 *          or issuer and a failed call are refused without quoting the token.
 * Boundary: test only; `fetch` and the job's environment are replaced on the driver, so nothing reaches ZITADEL.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0206; ADR 0173; STA-3856; STA-4010.
 */
import { describe, expect, it } from "@stackra/testing";

import type { IdentityAppSpec } from "#core/types/identity-app-spec.type";
import type { IdentityTargetSpec } from "#core/types/identity-target-spec.type";
import { ZitadelIdentityProviderAdminDriver } from "#node/drivers/zitadel-identity-provider-admin.driver";

/** The bootstrap token; it must never reach an error. */
const TOKEN = "bootstrap-secret-value";

/** One recorded request. */
type Sent = { url: string; method: string; headers: Record<string, string>; body: unknown };

/** A driver whose `fetch` answers `answers` in order and records each request. */
function driver(
  answers: { status?: number; body: unknown }[],
  env: Record<string, string | undefined> = { STACKRA_ZITADEL_BOOTSTRAP_TOKEN: TOKEN },
) {
  const sent: Sent[] = [];
  const idp = new ZitadelIdentityProviderAdminDriver();
  idp.env = env;
  idp.issuer = "https://id.staging.acme.example/";
  idp.fetch = (async (url: string, init: RequestInit) => {
    sent.push({
      url,
      method: init.method ?? "GET",
      headers: init.headers as Record<string, string>,
      body: init.body === undefined ? undefined : JSON.parse(init.body as string),
    });
    const answer = answers.shift() ?? { body: {} };
    return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200 });
  }) as typeof fetch;
  return { idp, sent };
}

/** A BFF app. */
const BFF: IdentityAppSpec = {
  key: "console",
  kind: "bff",
  redirectUris: ["https://console.staging.acme.example/auth/callback"],
  postLogoutRedirectUris: [],
  devMode: false,
  deviceCode: false,
  secret: ["IDENTITY_BFF_CLIENT_SECRET"],
  clientId: [],
};

/** The events target, a webhook, and the event types sent to it. */
const EVENTS: IdentityTargetSpec & { readonly types: readonly string[] } = {
  target: "auth-events",
  endpoint: "https://identity.staging.acme.example/idp/events",
  timeoutSeconds: 10,
  kind: "webhook",
  types: ["user.locked", "session.terminated"],
};

/** The claims target, a call (STA-4010). */
const CLAIMS: IdentityTargetSpec = {
  target: "stackra-claims",
  endpoint: "https://api.staging.acme.example/identity/identity/claims",
  timeoutSeconds: 10,
  kind: "call",
};

describe(ZitadelIdentityProviderAdminDriver, () => {
  it("finds and creates the organisation through the v2 organisation service", async () => {
    const { idp, sent } = driver([{ body: {} }, { body: { organizationId: "org-1" } }]);

    expect(await idp.findOrganization("Acme")).toBeNull();
    expect(await idp.createOrganization("Acme")).toBe("org-1");
    expect(sent[0]).toEqual({
      url: "https://id.staging.acme.example/v2/organizations/_search",
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${TOKEN}`,
      },
      body: {
        query: { limit: 2 },
        queries: [{ nameQuery: { name: "Acme", method: "TEXT_QUERY_METHOD_EQUALS" } }],
      },
    });
    expect(sent[1]?.body).toEqual({ name: "Acme" });
  });

  it("refuses two projects of one name, sending the organisation header", async () => {
    const { idp, sent } = driver([{ body: { result: [{ id: "1" }, { id: "2" }] } }]);

    await expect(idp.findProject("org-1", "acme-platform")).rejects.toThrow(
      "ZITADEL: 2 projects are named acme-platform; keep one",
    );
    expect(sent[0]?.headers["x-zitadel-orgid"]).toBe("org-1");
  });

  it("creates a BFF as a confidential web app and answers its secret once", async () => {
    const { idp, sent } = driver([
      { body: { appId: "app-1", clientId: "client-1", clientSecret: "the-secret" } },
    ]);

    const made = await idp.createApp("org-1", "project-1", BFF);

    expect(made).toEqual({
      app: {
        id: "app-1",
        clientId: "client-1",
        redirectUris: BFF.redirectUris,
        postLogoutRedirectUris: [],
      },
      secret: "the-secret",
    });
    expect(sent[0]?.url).toBe(
      "https://id.staging.acme.example/management/v1/projects/project-1/apps/oidc",
    );
    expect(sent[0]?.body).toMatchObject({
      name: "console",
      appType: "OIDC_APP_TYPE_WEB",
      authMethodType: "OIDC_AUTH_METHOD_TYPE_BASIC",
    });
  });

  it("creates a native app as a PKCE client with no secret", async () => {
    const { idp, sent } = driver([{ body: { appId: "app-2", clientId: "client-2" } }]);

    const made = await idp.createApp("org-1", "project-1", {
      ...BFF,
      key: "cli",
      kind: "native",
      deviceCode: true,
      secret: [],
    });

    expect(made.secret).toBeUndefined();
    expect(sent[0]?.body).toMatchObject({
      appType: "OIDC_APP_TYPE_NATIVE",
      authMethodType: "OIDC_AUTH_METHOD_TYPE_NONE",
      grantTypes: [
        "OIDC_GRANT_TYPE_AUTHORIZATION_CODE",
        "OIDC_GRANT_TYPE_REFRESH_TOKEN",
        "OIDC_GRANT_TYPE_DEVICE_CODE",
      ],
    });
  });

  it("sets an existing instance member's roles", async () => {
    const { idp, sent } = driver([{ status: 409, body: { message: "exists" } }, { body: {} }]);

    await idp.grantInstanceRoles("user-1", ["IAM_ORG_MANAGER"]);

    expect(sent.map(({ method, url }) => `${method} ${url}`)).toEqual([
      "POST https://id.staging.acme.example/admin/v1/members",
      "PUT https://id.staging.acme.example/admin/v1/members/user-1",
    ]);
  });

  it("answers the latest token expiry and refuses a date that does not parse", async () => {
    const { idp } = driver([
      {
        body: {
          result: [
            { id: "t1", expirationDate: "2027-01-01T00:00:00Z" },
            { id: "t2", expirationDate: "2027-06-01T00:00:00Z" },
          ],
        },
      },
      { body: { result: [{ id: "t3", expirationDate: "soon" }] } },
    ]);

    expect(await idp.tokenExpiry("org-1", "user-1")).toEqual(new Date("2027-06-01T00:00:00Z"));
    await expect(idp.tokenExpiry("org-1", "user-1")).rejects.toThrow(
      "ZITADEL: the token t3 of user-1 came back without a valid expiry",
    );
  });

  it("creates the target, replaces its key only when asked, and sends each event type to it", async () => {
    const { idp, sent } = driver([
      { body: { id: "target-1", signingKey: "key-1" } },
      { body: {} },
      { body: { signingKey: "key-2" } },
    ]);

    expect(await idp.createTarget(EVENTS)).toEqual({ id: "target-1", signingKey: "key-1" });
    expect(await idp.updateTarget("target-1", EVENTS, false)).toBeUndefined();
    expect(await idp.updateTarget("target-1", EVENTS, true)).toBe("key-2");
    await idp.setEventExecutions("target-1", EVENTS.types);

    expect(sent[0]?.body).toEqual({
      name: "auth-events",
      endpoint: EVENTS.endpoint,
      timeout: "10s",
      restWebhook: { interruptOnError: false },
    });
    expect(sent[1]?.body).not.toHaveProperty("expirationSigningKey");
    expect(sent[2]?.body).toMatchObject({ expirationSigningKey: "0s" });
    expect(sent.slice(3).map(({ method, body }) => [method, body])).toEqual([
      ["PUT", { condition: { event: { event: "user.locked" } }, targets: ["target-1"] }],
      ["PUT", { condition: { event: { event: "session.terminated" } }, targets: ["target-1"] }],
    ]);
  });

  it("creates the claims target as a call, as installClaimsAction does, and sets its function executions", async () => {
    const { idp, sent } = driver([
      { body: { id: "target-2", signingKey: "claims-key-1" } },
      { body: { signingKey: "claims-key-2" } },
    ]);

    expect(await idp.createTarget(CLAIMS)).toEqual({ id: "target-2", signingKey: "claims-key-1" });
    expect(await idp.updateTarget("target-2", CLAIMS, true)).toBe("claims-key-2");
    await idp.setFunctionExecutions("target-2", ["preuserinfo", "preaccesstoken"]);

    // The exact body `@stackra/identity`'s `installClaimsAction` sends: a restCall that fails the token on an error.
    expect(sent[0]).toMatchObject({
      method: "POST",
      url: "https://id.staging.acme.example/v2/actions/targets",
      body: {
        name: "stackra-claims",
        endpoint: CLAIMS.endpoint,
        timeout: "10s",
        restCall: { interruptOnError: true },
      },
    });
    expect(sent[0]?.body).not.toHaveProperty("restWebhook");
    expect(sent[1]).toMatchObject({
      url: "https://id.staging.acme.example/v2/actions/targets/target-2",
      body: { restCall: { interruptOnError: true }, expirationSigningKey: "0s" },
    });
    expect(sent.slice(2).map(({ method, url, body }) => [method, url, body])).toEqual([
      [
        "PUT",
        "https://id.staging.acme.example/v2/actions/executions",
        { condition: { function: { name: "preuserinfo" } }, targets: ["target-2"] },
      ],
      [
        "PUT",
        "https://id.staging.acme.example/v2/actions/executions",
        { condition: { function: { name: "preaccesstoken" } }, targets: ["target-2"] },
      ],
    ]);
  });

  it("finds a machine user through the service-account driver, in the organisation", async () => {
    const { idp, sent } = driver([{ body: { result: [{ id: "user-1" }] } }]);

    expect(await idp.findMachineUser("org-1", "identity-admin")).toBe("user-1");
    expect(sent[0]?.url).toBe("https://id.staging.acme.example/management/v1/users/_search");
    expect(sent[0]?.headers).toMatchObject({
      authorization: `Bearer ${TOKEN}`,
      "x-zitadel-orgid": "org-1",
    });
  });

  it("refuses a missing token or issuer and a failed call without quoting the token", async () => {
    await expect(driver([], {}).idp.findOrganization("Acme")).rejects.toThrow(
      "STACKRA_ZITADEL_BOOTSTRAP_TOKEN is not set",
    );
    const bad = driver([]);
    bad.idp.issuer = "http://id.example.com";
    await expect(bad.idp.findOrganization("Acme")).rejects.toThrow("https URL");
    const failed = driver([{ status: 403, body: { message: "denied" } }]);
    const refusal = await failed.idp
      .createProject("org-1", "acme-platform")
      .catch((error: unknown) => error);
    expect(String(refusal)).toContain("ZITADEL: create project: HTTP 403 (denied)");
    expect(String(refusal)).not.toContain(TOKEN);
  });
});
