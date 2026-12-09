/**
 * Stackra file contract:
 * Purpose: `ZitadelIdentityProviderAdminDriver`, the ZITADEL driver of the `IdentityProviderAdmin` port (STA-3856):
 *          bootstraps a self-hosted ZITADEL instance (v4 APIs) for `runway identity apply`. Organisations through the
 *          v2 organisation service; projects, OIDC apps, personal access tokens through the management API
 *          (`/management/v1`, with `x-zitadel-orgid`); instance members through the admin API (`/admin/v1/members`);
 *          Actions v2 targets and event executions through `/v2/actions`. Machine users are found and created by
 *          `ZitadelServiceAccountsDriver` (the `runway principals` driver), given this instance, token and organisation,
 *          so the two commands make machine users the same way.
 * Boundary: `fetch` only, through `requestJson`, against `issuer` (the plan's `https://<domain>`), with the token the
 *           job variable `tokenVariable` holds (`STACKRA_ZITADEL_BOOTSTRAP_TOKEN`), read per request by `secretOf`.
 *           A client secret, a token or a signing key ZITADEL answers is passed back once and never put in an error, a
 *           log or disk: an error names the step, the status and ZITADEL's own message. Two objects of one name are
 *           refused naming the name, so a re-run never makes a third. An instance member that exists already (409) has
 *           its roles set instead, so the roles are exactly the plan's.
 * Runtime: node
 * Governing contract: ADR 0206 (ZITADEL); ADR 0209 (decision 3); ADR 0173; ADR 0212 (decision 3); STA-1579; STA-3856.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the call is timed by `providerFetch`).
 */
import { Driver } from "@stackra/container";

import { SERVICE_PRINCIPAL_SETTINGS } from "#core/constants/service-principal-settings.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { IdentityProviderAdmin } from "#core/ports/identity-provider-admin.port";
import type { IdentityAppLive } from "#core/types/identity-app-live.type";
import type { IdentityAppSpec } from "#core/types/identity-app-spec.type";
import type { IdentityEventsSpec } from "#core/types/identity-events-spec.type";
import { ZitadelServiceAccountsDriver } from "#node/drivers/zitadel-service-accounts.driver";
import { providerFetch } from "#node/functions/provider-fetch.function";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** An instance URL: https and a host. */
const ISSUER = /^https:\/\/[^\s/]+$/;

/** The most rows one search asks for (ZITADEL's own page limit). */
const PAGE = 1000;

/** ZITADEL's exact-match text method on the v1 and v2 search queries. */
const EQUALS = "TEXT_QUERY_METHOD_EQUALS";

/** The rows of a search answer. */
function rowsOf(body: Record<string, unknown>): Record<string, unknown>[] {
  return Array.isArray(body["result"]) ? (body["result"] as Record<string, unknown>[]) : [];
}

/** A string field of an answer, refused naming the step when it is missing. */
function field(body: Record<string, unknown>, name: string, what: string): string {
  const value = body[name];
  if (typeof value !== "string" || value === "")
    throw new RunwayUnresolvedError(`ZITADEL: ${what} answered no ${name}`);
  return value;
}

/** The one row of a search, `null` for none; two are refused naming the kind and name. */
function oneOf(
  rows: Record<string, unknown>[],
  kind: string,
  name: string,
): Record<string, unknown> | null {
  if (rows.length > 1)
    throw new RunwayUnresolvedError(`ZITADEL: ${rows.length} ${kind}s are named ${name}; keep one`);
  return rows[0] ?? null;
}

/** A list of strings, or empty. */
function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

/**
 * A ZITADEL instance's management APIs, as the bootstrap uses them.
 *
 * @example
 * const idp = new ZitadelIdentityProviderAdminDriver();
 * idp.issuer = "https://id.staging.acme.example";
 * const org = (await idp.findOrganization("Acme")) ?? (await idp.createOrganization("Acme"));
 */
export class ZitadelIdentityProviderAdminDriver extends Driver(IdentityProviderAdmin) {
  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch` with the configured provider timeout (`RunwayConfig.providerTimeout`, 30 s); a test replaces it. */
  fetch: typeof fetch = providerFetch("runway.zitadel_identity_provider_admin");

  /** The instance's URL (`https://id.staging.acme.example`); the plan's issuer. */
  issuer = "";

  /** The job variable holding the bootstrap token. */
  tokenVariable = "STACKRA_ZITADEL_BOOTSTRAP_TOKEN";

  /** The organisation by its name. */
  override async findOrganization(name: string): Promise<string | null> {
    const { body } = await this.call("find organisation", "POST", "/v2/organizations/_search", {
      body: { query: { limit: 2 }, queries: [{ nameQuery: { name, method: EQUALS } }] },
    });
    const row = oneOf(rowsOf(body), "organisation", name);
    return row === null ? null : field(row, "id", "find organisation");
  }

  /** Creates the organisation. */
  override async createOrganization(name: string): Promise<string> {
    const { body } = await this.call("create organisation", "POST", "/v2/organizations", {
      body: { name },
    });
    return field(body, "organizationId", "create organisation");
  }

  /** The project by its name in the organisation. */
  override async findProject(organization: string, name: string): Promise<string | null> {
    const { body } = await this.call("find project", "POST", "/management/v1/projects/_search", {
      organization,
      body: { query: { limit: 2 }, queries: [{ nameQuery: { name, method: EQUALS } }] },
    });
    const row = oneOf(rowsOf(body), "project", name);
    return row === null ? null : field(row, "id", "find project");
  }

  /** Creates the project; tokens carry its roles. */
  override async createProject(organization: string, name: string): Promise<string> {
    const { body } = await this.call("create project", "POST", "/management/v1/projects", {
      organization,
      body: { name, projectRoleAssertion: true },
    });
    return field(body, "id", "create project");
  }

  /** The app by its name in the project, with its client id and URIs. */
  override async findApp(
    organization: string,
    project: string,
    name: string,
  ): Promise<IdentityAppLive | null> {
    const { body } = await this.call(
      "find app",
      "POST",
      `/management/v1/projects/${encodeURIComponent(project)}/apps/_search`,
      {
        organization,
        body: { query: { limit: 2 }, queries: [{ nameQuery: { name, method: EQUALS } }] },
      },
    );
    const row = oneOf(rowsOf(body), "app", name);
    if (row === null) return null;
    const oidc = (row["oidcConfig"] ?? {}) as Record<string, unknown>;
    return {
      id: field(row, "id", "find app"),
      clientId: field(oidc, "clientId", `find app ${name}`),
      redirectUris: strings(oidc["redirectUris"]),
      postLogoutRedirectUris: strings(oidc["postLogoutRedirectUris"]),
    };
  }

  /** Creates the OIDC app; a BFF is a confidential web client (basic auth), a native app a PKCE client. */
  override async createApp(
    organization: string,
    project: string,
    spec: IdentityAppSpec,
  ): Promise<{ readonly app: IdentityAppLive; readonly secret: string | undefined }> {
    const { body } = await this.call(
      `create app ${spec.key}`,
      "POST",
      `/management/v1/projects/${encodeURIComponent(project)}/apps/oidc`,
      { organization, body: { name: spec.key, ...this.oidcConfig(spec) } },
    );
    const secret = body["clientSecret"];
    if (spec.kind === "bff" && (typeof secret !== "string" || secret === ""))
      throw new RunwayUnresolvedError(
        `ZITADEL: creating app ${spec.key} answered no client secret`,
      );
    return {
      app: {
        id: field(body, "appId", `create app ${spec.key}`),
        clientId: field(body, "clientId", `create app ${spec.key}`),
        redirectUris: [...spec.redirectUris],
        postLogoutRedirectUris: [...spec.postLogoutRedirectUris],
      },
      secret: spec.kind === "bff" ? (secret as string) : undefined,
    };
  }

  /** Replaces the app's OIDC settings with the plan's. */
  override async updateApp(
    organization: string,
    project: string,
    appId: string,
    spec: IdentityAppSpec,
  ): Promise<void> {
    await this.call(
      `update app ${spec.key}`,
      "PUT",
      `/management/v1/projects/${encodeURIComponent(project)}/apps/${encodeURIComponent(appId)}/oidc_config`,
      { organization, body: this.oidcConfig(spec) },
    );
  }

  /** Issues a new client secret. */
  override async rotateAppSecret(
    organization: string,
    project: string,
    appId: string,
  ): Promise<string> {
    const { body } = await this.call(
      "issue client secret",
      "POST",
      `/management/v1/projects/${encodeURIComponent(project)}/apps/${encodeURIComponent(appId)}/oidc_config/_generate_client_secret`,
      { organization, body: {} },
    );
    return field(body, "clientSecret", "issue client secret");
  }

  /** The machine user, through `ZitadelServiceAccountsDriver`. */
  override async findMachineUser(organization: string, userName: string): Promise<string | null> {
    return this.accounts(organization).find(userName);
  }

  /** Creates the machine user, through `ZitadelServiceAccountsDriver`. */
  override async createMachineUser(
    organization: string,
    userName: string,
    description: string,
  ): Promise<string> {
    return this.accounts(organization).create(userName, description);
  }

  /** Adds the instance member, or sets its roles when it is one already. */
  override async grantInstanceRoles(userId: string, roles: readonly string[]): Promise<void> {
    const { status } = await this.call("add instance member", "POST", "/admin/v1/members", {
      body: { userId, roles },
      accept: [409],
    });
    if (status === 409)
      await this.call(
        "set instance member roles",
        "PUT",
        `/admin/v1/members/${encodeURIComponent(userId)}`,
        {
          body: { roles },
        },
      );
  }

  /** The latest expiry of the user's personal access tokens. */
  override async tokenExpiry(organization: string, userId: string): Promise<Date | null> {
    const { body } = await this.call(
      "list tokens",
      "POST",
      `/management/v1/users/${encodeURIComponent(userId)}/pats/_search`,
      { organization, body: { query: { limit: PAGE } } },
    );
    let latest: Date | null = null;
    for (const row of rowsOf(body)) {
      const at =
        typeof row["expirationDate"] === "string" ? new Date(row["expirationDate"]) : undefined;
      if (at === undefined || Number.isNaN(at.getTime()))
        throw new RunwayUnresolvedError(
          `ZITADEL: the token ${String(row["id"])} of ${userId} came back without a valid expiry`,
        );
      if (latest === null || at > latest) latest = at;
    }
    return latest;
  }

  /** Issues a personal access token. */
  override async issueToken(
    organization: string,
    userId: string,
    expiresAt: Date,
  ): Promise<{ readonly id: string; readonly token: string }> {
    const { body } = await this.call(
      "issue token",
      "POST",
      `/management/v1/users/${encodeURIComponent(userId)}/pats`,
      { organization, body: { expirationDate: expiresAt.toISOString() } },
    );
    return {
      id: field(body, "tokenId", "issue token"),
      token: field(body, "token", "issue token"),
    };
  }

  /** The target by its name. */
  override async findTarget(
    name: string,
  ): Promise<{ readonly id: string; readonly endpoint: string } | null> {
    const { body } = await this.call("find target", "POST", "/v2/actions/targets/search", {
      body: {
        filters: [{ targetNameFilter: { targetName: name, method: "TEXT_FILTER_METHOD_EQUALS" } }],
      },
    });
    const row = oneOf(rowsOf(body), "target", name);
    if (row === null) return null;
    return {
      id: field(row, "id", "find target"),
      endpoint: typeof row["endpoint"] === "string" ? row["endpoint"] : "",
    };
  }

  /** Creates the target as a webhook that does not hold up the event on an error. */
  override async createTarget(
    spec: IdentityEventsSpec,
  ): Promise<{ readonly id: string; readonly signingKey: string }> {
    const { body } = await this.call("create target", "POST", "/v2/actions/targets", {
      body: this.targetBody(spec),
    });
    return {
      id: field(body, "id", "create target"),
      signingKey: field(body, "signingKey", "create target"),
    };
  }

  /** Updates the target; `expirationSigningKey: 0s` makes ZITADEL replace the key at once and answer it. */
  override async updateTarget(
    id: string,
    spec: IdentityEventsSpec,
    rotateKey: boolean,
  ): Promise<string | undefined> {
    const { body } = await this.call(
      "update target",
      "POST",
      `/v2/actions/targets/${encodeURIComponent(id)}`,
      {
        body: { ...this.targetBody(spec), ...(rotateKey ? { expirationSigningKey: "0s" } : {}) },
      },
    );
    return rotateKey ? field(body, "signingKey", "update target") : undefined;
  }

  /** One event execution per type, each calling the target. */
  override async setEventExecutions(targetId: string, types: readonly string[]): Promise<void> {
    for (const event of types)
      // oxlint-disable-next-line no-await-in-loop -- reason: one execution at a time, so a failure names its event
      await this.call(`send ${event}`, "PUT", "/v2/actions/executions", {
        body: { condition: { event: { event } }, targets: [targetId] },
      });
  }

  /** The OIDC settings of an app, ZITADEL's field names. */
  private oidcConfig(spec: IdentityAppSpec): Record<string, unknown> {
    const bff = spec.kind === "bff";
    return {
      redirectUris: [...spec.redirectUris],
      postLogoutRedirectUris: [...spec.postLogoutRedirectUris],
      responseTypes: ["OIDC_RESPONSE_TYPE_CODE"],
      grantTypes: [
        "OIDC_GRANT_TYPE_AUTHORIZATION_CODE",
        "OIDC_GRANT_TYPE_REFRESH_TOKEN",
        ...(spec.deviceCode ? ["OIDC_GRANT_TYPE_DEVICE_CODE"] : []),
      ],
      appType: bff ? "OIDC_APP_TYPE_WEB" : "OIDC_APP_TYPE_NATIVE",
      authMethodType: bff ? "OIDC_AUTH_METHOD_TYPE_BASIC" : "OIDC_AUTH_METHOD_TYPE_NONE",
      accessTokenType: "OIDC_TOKEN_TYPE_JWT",
      devMode: spec.devMode,
    };
  }

  /** The body of a target, ZITADEL's field names. */
  private targetBody(spec: IdentityEventsSpec): Record<string, unknown> {
    return {
      name: spec.target,
      endpoint: spec.endpoint,
      timeout: `${spec.timeoutSeconds}s`,
      restWebhook: { interruptOnError: false },
    };
  }

  /** The service-account driver for `organization` on this instance, sharing this driver's `fetch`. */
  private accounts(organization: string): ZitadelServiceAccountsDriver {
    const variables = SERVICE_PRINCIPAL_SETTINGS.variables;
    const accounts = new ZitadelServiceAccountsDriver();
    accounts.env = {
      [variables.issuer]: this.base(),
      [variables.token]: secretOf(this.env, this.tokenVariable),
      [variables.organization]: organization,
    };
    accounts.fetch = this.fetch;
    return accounts;
  }

  /** The instance URL, checked. */
  private base(): string {
    const issuer = this.issuer.replace(/\/+$/, "");
    if (!ISSUER.test(issuer))
      throw new RunwayUnresolvedError(
        `the ZITADEL driver needs the instance's https URL (https://id.example.com)`,
      );
    return issuer;
  }

  /** One request with the bearer token and, when given, the organisation header. */
  private call(
    what: string,
    method: string,
    path: string,
    request: {
      readonly organization?: string;
      readonly body?: unknown;
      readonly accept?: readonly number[];
    },
  ): ReturnType<typeof requestJson> {
    return requestJson(this.fetch, {
      what: `ZITADEL: ${what}`,
      method,
      url: `${this.base()}${path}`,
      headers: {
        authorization: `Bearer ${secretOf(this.env, this.tokenVariable)}`,
        ...(request.organization === undefined ? {} : { "x-zitadel-orgid": request.organization }),
      },
      ...(request.body === undefined ? {} : { body: request.body }),
      ...(request.accept === undefined ? {} : { accept: request.accept }),
    });
  }
}
