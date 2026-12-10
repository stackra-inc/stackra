/**
 * Stackra file contract:
 * Purpose: unit tests of `identityApplyPlan` (STA-3856): staging resolves to the instance serving it, with the callbacks
 *          and vault locations of every environment that instance serves (this product's own `/runtime` in the vault
 *          environment `vaultLayoutOf` maps it to: `production` is `prod`, `preview` shares `staging`), the default
 *          names and roles filled in, a consumer folder narrowed to its names, and a BFF's `http://` callback in dev
 *          mode; and every refusal names its path (no block, no bootstrap, no instance or two, a native app with a
 *          secret, one name for two values, a narrowed name no value has, no events endpoint for the instance, a folder
 *          with no project and no vault section, no vault location, a production `http://` callback, an unknown
 *          environment). The claims target (STA-4010): planned with the runtime install's name, timeout and functions
 *          and the default key name, renamed and narrowed by the block, and refused without the instance's endpoint or
 *          when its key shares a name with another value.
 * Boundary: test only; the root runway is checked by `parseRunway`, as `readRunway` would.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0206 (decision 8); ADR 0290 (decision 8); STA-3856; STA-4010.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { identityApplyPlan } from "#core/functions/identity-apply-plan.function";
import { parseRunway } from "#core/functions/parse-runway.function";
import type { RootRunway } from "#core/types/root-runway.type";

/** The platform bootstrap: a console BFF, a mobile native app, the admin and the events target; the billing product takes four names. */
const BOOTSTRAP = {
  org: "Acme",
  project: "acme-platform",
  apps: {
    console: {
      kind: "bff",
      redirectUris: {
        dev: ["http://localhost:5173/auth/callback"],
        staging: ["https://console.staging.acme.example/auth/callback"],
        production: ["https://console.acme.example/auth/callback"],
      },
      postLogoutRedirectUris: { staging: ["https://console.staging.acme.example/"] },
    },
    mobile: { kind: "native", redirectUris: { staging: ["acme://auth/callback"] } },
    desk: { kind: "bff", redirectUris: { production: ["https://desk.acme.example/cb"] } },
  },
  events: {
    endpoint: {
      nonprod: "https://identity.staging.acme.example/idp/events",
      prod: "https://identity.acme.example/idp/events",
    },
  },
  vault: {
    staging: [
      { project: "acme-billing", names: ["STACKRA_BEARER_AUDIENCE", "IDENTITY_BFF_CLIENT_SECRET"] },
    ],
  },
};

/** The two instances. */
const INSTANCES = {
  nonprod: { domain: "id.staging.acme.example", environments: ["dev", "preview", "staging"] },
  prod: { domain: "id.acme.example", environments: ["production"] },
};

/** A root runway with `zitadel` as its block and, unless `vault` is false, the product's vault section. */
function rootWith(zitadel?: unknown, vault = true): RootRunway {
  return parseRunway("root", {
    version: 3,
    project: "os",
    environments: {},
    ...(vault ? { vault: { project: "acme-platform" } } : {}),
    ...(zitadel === undefined ? {} : { providers: { zitadel } }),
  });
}

/** The bootstrap with `change` applied over it. */
function withBootstrap(change: Record<string, unknown>): RootRunway {
  return rootWith({ instances: INSTANCES, bootstrap: { ...BOOTSTRAP, ...change } });
}

/** The paths a refusal names. */
function pathsOf(root: RootRunway, environment = "staging"): string[] {
  try {
    identityApplyPlan(root, environment);
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error.issues.map((issue) => issue.path);
    throw error;
  }
  return [];
}

describe(identityApplyPlan, () => {
  it("plans the instance serving staging with its environments' callbacks and vault locations", () => {
    const plan = identityApplyPlan(withBootstrap({}), "staging");

    expect(plan).toEqual({
      environment: "staging",
      instance: "nonprod",
      issuer: "https://id.staging.acme.example",
      environments: ["dev", "preview", "staging"],
      tokenVariable: "STACKRA_ZITADEL_BOOTSTRAP_TOKEN",
      org: "Acme",
      project: "acme-platform",
      audience: ["STACKRA_BEARER_AUDIENCE"],
      apps: [
        {
          key: "console",
          kind: "bff",
          redirectUris: [
            "http://localhost:5173/auth/callback",
            "https://console.staging.acme.example/auth/callback",
          ],
          postLogoutRedirectUris: ["https://console.staging.acme.example/"],
          devMode: true,
          deviceCode: false,
          secret: ["IDENTITY_BFF_CLIENT_SECRET"],
          clientId: [],
        },
        {
          key: "mobile",
          kind: "native",
          redirectUris: ["acme://auth/callback"],
          postLogoutRedirectUris: [],
          devMode: false,
          deviceCode: false,
          secret: [],
          clientId: [],
        },
      ],
      admin: {
        userName: "identity-admin",
        roles: ["IAM_ORG_MANAGER"],
        secret: ["IDENTITY_IDP_ADMIN_TOKEN"],
        tokenDays: 365,
      },
      events: expect.objectContaining({
        target: "auth-events",
        endpoint: "https://identity.staging.acme.example/idp/events",
        timeoutSeconds: 10,
        secret: ["IDENTITY_IDP_EVENTS_SIGNING_KEY"],
      }),
      claims: null,
      vault: [
        { path: "acme-platform/dev:/runtime", names: null },
        { path: "acme-platform/staging:/runtime", names: null },
        {
          path: "acme-billing/staging:/runtime",
          names: ["STACKRA_BEARER_AUDIENCE", "IDENTITY_BFF_CLIENT_SECRET"],
        },
      ],
    });
    expect(plan.events?.types).toContain("user.human.password.check.succeeded");
  });

  it("plans production on its own instance, https only, with the production endpoint", () => {
    const plan = identityApplyPlan(
      withBootstrap({
        apps: { desk: BOOTSTRAP.apps.desk },
        admin: {
          roles: ["org_manager", "user_manager"],
          secret: ["A_TOKEN", "B_TOKEN"],
          tokenDays: 90,
        },
      }),
      "production",
    );

    expect(plan.instance).toBe("prod");
    expect(plan.apps.map((app) => [app.key, app.devMode])).toEqual([["desk", false]]);
    expect(plan.admin).toEqual({
      userName: "identity-admin",
      roles: ["IAM_ORG_MANAGER", "IAM_USER_MANAGER"],
      secret: ["A_TOKEN", "B_TOKEN"],
      tokenDays: 90,
    });
    expect(plan.events?.endpoint).toBe("https://identity.acme.example/idp/events");
    // The vault names production `prod` (vaultLayoutOf): the values land where `runway vault ensure` made the folder.
    expect(plan.vault).toEqual([{ path: "acme-platform/prod:/runtime", names: null }]);
  });

  it("leaves the admin and the target out when the block turns them off", () => {
    const { events: _events, ...rest } = BOOTSTRAP;
    const plan = identityApplyPlan(
      rootWith({ instances: INSTANCES, bootstrap: { ...rest, admin: false } }),
      "staging",
    );

    expect([plan.admin, plan.events]).toEqual([null, null]);
  });

  it("refuses a root runway without the block or without bootstrap", () => {
    expect(pathsOf(rootWith())).toEqual(["providers.zitadel"]);
    expect(pathsOf(rootWith({ instances: INSTANCES }))).toEqual(["providers.zitadel.bootstrap"]);
  });

  it("refuses an environment no instance serves, or two serve", () => {
    const one = { nonprod: INSTANCES.nonprod };
    expect(pathsOf(rootWith({ instances: one, bootstrap: BOOTSTRAP }), "production")).toEqual([
      "providers.zitadel.instances",
    ]);
    const two = { ...INSTANCES, extra: { domain: "id.x.example", environments: ["staging"] } };
    expect(pathsOf(rootWith({ instances: two, bootstrap: BOOTSTRAP }))).toEqual([
      "providers.zitadel.instances",
    ]);
    expect(pathsOf(withBootstrap({}), "qa")).toEqual(["environment"]);
  });

  it("refuses an invalid block, naming the path", () => {
    expect(pathsOf(withBootstrap({ vault: { staging: [{ path: "runtime" }] } }))).toEqual([
      "providers.zitadel.bootstrap.vault.staging.0.path",
    ]);
  });

  it("names every cross-field failure at once", () => {
    expect(
      pathsOf(
        withBootstrap({
          apps: {
            console: { ...BOOTSTRAP.apps.console, secret: "IDENTITY_IDP_ADMIN_TOKEN" },
            mobile: { ...BOOTSTRAP.apps.mobile, secret: "MOBILE_SECRET" },
          },
          events: { endpoint: { prod: "https://identity.acme.example/idp/events" } },
          vault: { staging: [{ project: "acme-billing", names: ["NOBODY"] }] },
        }),
      ),
    ).toEqual([
      "providers.zitadel.bootstrap.apps.mobile.secret",
      "providers.zitadel.bootstrap.admin.secret",
      "providers.zitadel.bootstrap.events.endpoint.nonprod",
      "providers.zitadel.bootstrap.vault.staging.0.names",
    ]);
  });

  it("refuses a folder with no project when the root runway has no vault section", () => {
    const root = rootWith(
      { instances: INSTANCES, bootstrap: { ...BOOTSTRAP, vault: { staging: [{}] } } },
      false,
    );

    expect(pathsOf(root)).toEqual([
      "providers.zitadel.bootstrap.vault.staging.0.project",
      "providers.zitadel.bootstrap.vault",
    ]);
  });

  it("refuses an http:// BFF callback on an instance that serves production, and no vault location", () => {
    const desk = { kind: "bff", redirectUris: { production: ["http://desk.acme.example/cb"] } };
    const root = rootWith(
      { instances: INSTANCES, bootstrap: { ...BOOTSTRAP, apps: { desk } } },
      false,
    );

    expect(pathsOf(root, "production")).toEqual([
      "providers.zitadel.bootstrap.apps.desk.redirectUris.production.0",
      "providers.zitadel.bootstrap.vault",
    ]);
  });

  it("plans the claims target with the runtime install's name, timeout and functions", () => {
    const plan = identityApplyPlan(
      withBootstrap({
        claims: {
          endpoint: { nonprod: "https://api.staging.acme.example/identity/identity/claims" },
        },
        vault: {
          staging: [{ project: "acme-billing", names: ["ZITADEL_CLAIMS_SIGNING_KEY"] }],
        },
      }),
      "staging",
    );

    expect(plan.claims).toEqual({
      target: "stackra-claims",
      endpoint: "https://api.staging.acme.example/identity/identity/claims",
      timeoutSeconds: 10,
      functions: ["preuserinfo", "preaccesstoken"],
      secret: ["ZITADEL_CLAIMS_SIGNING_KEY"],
    });
  });

  it("takes the claims block's own target name, timeout and key names", () => {
    const plan = identityApplyPlan(
      withBootstrap({
        // one BFF app on production, as the production plan above: two would share the default client secret name
        apps: { desk: BOOTSTRAP.apps.desk },
        claims: {
          target: "os-claims",
          endpoint: { prod: "https://api.acme.example/identity/identity/claims" },
          timeoutSeconds: 5,
          secret: ["ZITADEL_CLAIMS_SIGNING_KEY", "OS_CLAIMS_KEY"],
        },
      }),
      "production",
    );

    expect(plan.claims).toMatchObject({
      target: "os-claims",
      endpoint: "https://api.acme.example/identity/identity/claims",
      timeoutSeconds: 5,
      secret: ["ZITADEL_CLAIMS_SIGNING_KEY", "OS_CLAIMS_KEY"],
    });
  });

  it("refuses a claims block without the instance's endpoint, or whose key shares a name", () => {
    expect(
      pathsOf(
        withBootstrap({
          claims: {
            endpoint: { prod: "https://api.acme.example/identity/identity/claims" },
            secret: "IDENTITY_IDP_EVENTS_SIGNING_KEY",
          },
        }),
      ),
    ).toEqual([
      "providers.zitadel.bootstrap.claims.secret",
      "providers.zitadel.bootstrap.claims.endpoint.nonprod",
    ]);
    expect(
      pathsOf(withBootstrap({ claims: { endpoint: { nonprod: "http://plain.example/claims" } } })),
    ).toEqual(["providers.zitadel.bootstrap.claims.endpoint.nonprod"]);
  });
});
