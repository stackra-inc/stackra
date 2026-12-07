/**
 * Stackra file contract:
 * Purpose: `ZitadelServiceAccountsDriver`, the ZITADEL driver of the `ServiceAccounts` port (STA-3586): finds a
 *          service account (a ZITADEL machine user) by its exact user name, creates one that signs in with the JWT
 *          profile (`ACCESS_TOKEN_TYPE_JWT`), and issues a JSON key for one, answering the key file
 *          `@stackra/identity`'s `ZitadelServiceTokensDriver` reads (`keyId`, `key`, `userId`).
 * Boundary: `fetch` only, against the management API (`/management/v1`) of the instance `STACKRA_ZITADEL_ISSUER` names,
 *           with the job's `STACKRA_ZITADEL_PROVISIONER_TOKEN` (a user that may manage the organisation's users), read
 *           per request, and `STACKRA_ZITADEL_ORGANIZATION_ID` as `x-zitadel-orgid` when set. The token and the key
 *           file never reach an error, a log or disk: an error names the step, the status and ZITADEL's own message,
 *           and a key answer that is not a key file is refused without quoting it.
 * Runtime: node
 * Governing contract: ADR 0209 (decision 3); ADR 0206 (ZITADEL); ADR 0173; STA-3567; STA-3586.
 */
import { Driver } from "@stackra/container";

import { SERVICE_PRINCIPAL_SETTINGS } from "#core/constants/service-principal-settings.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { ServiceAccounts } from "#core/ports/service-accounts.port";
import type { ServiceAccountKey } from "#core/types/service-account-key.type";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** The job variables this driver reads. */
const VARIABLES = SERVICE_PRINCIPAL_SETTINGS.variables;

/** An instance URL: https, a host, and no trailing slash once trimmed. */
const ISSUER = /^https:\/\/[^\s/]+(\/\S*)?$/;

/**
 * The fields of a key file that identify it, or none when it is not JSON. JSON.parse quotes what it failed on, which
 * is the secret, so its error is never passed on.
 */
function keyFileFields(file: string): { keyId?: unknown; key?: unknown; userId?: unknown } {
  try {
    const value: unknown = JSON.parse(file);
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * ZITADEL's service accounts through its management API.
 *
 * @example
 * const accounts = new ZitadelServiceAccountsDriver();
 * const subject = (await accounts.find("svc.pay.payments.production")) ?? (await accounts.create("svc.pay.payments.production", "pay.payments"));
 */
export class ZitadelServiceAccountsDriver extends Driver(ServiceAccounts) {
  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  fetch: typeof fetch = globalThis.fetch;

  /** The machine user named exactly `userName`, or `null`. */
  override async find(userName: string): Promise<string | null> {
    const { body } = await requestJson(this.fetch, {
      what: "ZITADEL: find service account",
      method: "POST",
      url: `${this.base()}/users/_search`,
      headers: this.headers(),
      body: {
        query: { limit: 2 },
        queries: [{ userNameQuery: { userName, method: "TEXT_QUERY_METHOD_EQUALS" } }],
      },
    });
    const found = Array.isArray(body["result"]) ? (body["result"] as { id?: unknown }[]) : [];
    if (found.length > 1)
      throw new RunwayUnresolvedError(
        `ZITADEL: ${found.length} users are named ${userName}; keep one`,
      );
    const id = found[0]?.id;
    return typeof id === "string" && id !== "" ? id : null;
  }

  /** Creates the machine user with JWT access tokens and answers its user id. */
  override async create(userName: string, description: string): Promise<string> {
    const { body } = await requestJson(this.fetch, {
      what: "ZITADEL: create service account",
      method: "POST",
      url: `${this.base()}/users/machine`,
      headers: this.headers(),
      body: {
        userName,
        name: userName,
        description,
        accessTokenType: "ACCESS_TOKEN_TYPE_JWT",
      },
    });
    const id = body["userId"];
    if (typeof id !== "string" || id === "")
      throw new RunwayUnresolvedError(`ZITADEL: creating ${userName} answered no user id`);
    return id;
  }

  /** Issues a JSON key valid until `expiresAt` and answers its id and key file. */
  override async issueKey(userId: string, expiresAt: Date): Promise<ServiceAccountKey> {
    const { body } = await requestJson(this.fetch, {
      what: "ZITADEL: issue service account key",
      method: "POST",
      url: `${this.base()}/users/${encodeURIComponent(userId)}/keys`,
      headers: this.headers(),
      body: { type: "KEY_TYPE_JSON", expirationDate: expiresAt.toISOString() },
    });
    const id = body["keyId"];
    const details = body["keyDetails"];
    if (typeof id !== "string" || typeof details !== "string")
      throw new RunwayUnresolvedError(`ZITADEL: the key of ${userId} came back without its file`);
    const file = Buffer.from(details, "base64").toString("utf8");
    const parsed = keyFileFields(file);
    if (parsed.keyId !== id || typeof parsed.key !== "string" || parsed.userId !== userId)
      throw new RunwayUnresolvedError(
        `ZITADEL: the key ${id} of ${userId} is not a key file for that account`,
      );
    return { id, file };
  }

  /** The management API's base URL. */
  private base(): string {
    const issuer = (this.env[VARIABLES.issuer] ?? "").replace(/\/+$/, "");
    if (!ISSUER.test(issuer))
      throw new RunwayUnresolvedError(
        `${VARIABLES.issuer} must hold the ZITADEL instance's https URL (https://id.example.com)`,
      );
    return `${issuer}/management/v1`;
  }

  /** The bearer header and, when set, the organisation the accounts live in. */
  private headers(): Record<string, string> {
    const organization = this.env[VARIABLES.organization];
    return {
      authorization: `Bearer ${secretOf(this.env, VARIABLES.token)}`,
      ...(organization === undefined || organization === ""
        ? {}
        : { "x-zitadel-orgid": organization }),
    };
  }
}
