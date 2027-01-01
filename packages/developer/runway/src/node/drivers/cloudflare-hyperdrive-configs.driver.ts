/**
 * Stackra file contract:
 * Purpose: `CloudflareHyperdriveConfigsDriver`, the `cloudflare-api` driver of the `HyperdriveConfigs` port (ADR 0544
 *          decision 3, ADR 0542 decision 3): finds a Hyperdrive configuration by name in the account, creates it or
 *          updates it in place, reads it back for plan and drift, and removes it. Supports both Cloudflare Tunnel
 *          origins behind Access (`access_client_id` + `access_client_secret` for self-hosted clusters) and direct
 *          public TLS origins (`host` + `port` for managed clusters such as Neon).
 * Boundary: caching is ALWAYS sent disabled (`caching: { disabled: true }`), whatever the spec says, and a live
 *           configuration with caching on reads back as `caching: true` so plan and drift report it. The account id,
 *           API token and (when present) Access service token are read from the job's environment by NAME
 *           (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and the two names the cluster file gives); the role's
 *           password is the one value a caller passes in memory. None of them is logged, returned or put in an error:
 *           `requestJson` errors carry the status and Cloudflare's message only. The answer is the configuration's id,
 *           which is not a secret.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 3, 7, 9; Contract; proposed, STA-3616); ADR 0542 (decision 3); ADR 0238; ADR 0173.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { HyperdriveConfigs } from "#core/ports/hyperdrive-configs.port";
import type { HyperdriveRef } from "#core/types/hyperdrive-ref.type";
import type { HyperdriveSpec } from "#core/types/hyperdrive-spec.type";
import type { HyperdriveState } from "#core/types/hyperdrive-state.type";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** Cloudflare's API root. */
const API = "https://api.cloudflare.com/client/v4";

/** The shape of one configuration as the API answers it (the password is never answered). */
interface ApiConfig {
  readonly id?: unknown;
  readonly name?: unknown;
  readonly origin?: {
    readonly host?: unknown;
    readonly database?: unknown;
    readonly user?: unknown;
  };
  readonly caching?: { readonly disabled?: unknown };
  readonly origin_connection_limit?: unknown;
}

/** A string field, or "" when the API answered none. */
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** A live configuration in the port's shape. */
function stateOf(config: ApiConfig): HyperdriveState {
  return {
    id: text(config.id),
    name: text(config.name),
    originHost: text(config.origin?.host),
    database: text(config.origin?.database),
    user: text(config.origin?.user),
    ...(typeof config.origin_connection_limit === "number"
      ? { originConnectionLimit: config.origin_connection_limit }
      : {}),
    // Absent `caching` means Cloudflare's default, which is caching ON: that is drift too.
    caching: config.caching?.disabled !== true,
  };
}

/**
 * Hyperdrive through Cloudflare's API.
 *
 * @example
 * const hyperdrive = new CloudflareHyperdriveConfigsDriver();
 * const ref = await hyperdrive.ensure(specs.hyperdrive, password); // { id: "a1b2…", name: "pay-main-production" }
 */
export class CloudflareHyperdriveConfigsDriver extends Driver(HyperdriveConfigs) {
  /** The driver's name. */
  readonly driver: string = "cloudflare-api";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  fetch: typeof fetch = globalThis.fetch;

  /** Creates or updates `spec.name`, caching off, and answers its id. */
  override async ensure(spec: HyperdriveSpec, password: string): Promise<HyperdriveRef> {
    const found = (await this.list()).find((config) => config.name === spec.name);
    const useAccess =
      spec.accessClientIdName !== undefined && spec.accessClientSecretName !== undefined;
    const origin = useAccess
      ? {
          scheme: "postgres",
          host: spec.originHost,
          database: spec.database,
          user: spec.user,
          password,
          access_client_id: secretOf(this.env, spec.accessClientIdName),
          access_client_secret: secretOf(this.env, spec.accessClientSecretName),
        }
      : {
          scheme: "postgres",
          host: spec.originHost,
          port: spec.port ?? 5432,
          database: spec.database,
          user: spec.user,
          password,
        };
    const body = {
      name: spec.name,
      origin,
      // ADR 0542 decision 3: never cache query results in front of a transactional database.
      caching: { disabled: true },
      origin_connection_limit: spec.originConnectionLimit,
    };
    const id = typeof found?.id === "string" ? found.id : undefined;
    const { body: answer } = await requestJson(this.fetch, {
      what:
        id === undefined ? `Hyperdrive: create ${spec.name}` : `Hyperdrive: update ${spec.name}`,
      method: id === undefined ? "POST" : "PUT",
      url: id === undefined ? this.base() : `${this.base()}/${id}`,
      headers: this.headers(),
      body,
    });
    const result = answer["result"] as ApiConfig | undefined;
    const answered = typeof result?.id === "string" ? result.id : id;
    if (answered === undefined)
      throw new RunwayUnresolvedError(`Hyperdrive: ${spec.name} answered no id`);
    return { id: answered, name: spec.name };
  }

  /** The live configuration named `name`, or null. */
  override async describe(name: string): Promise<HyperdriveState | null> {
    const found = (await this.list()).find((config) => config.name === name);
    return found === undefined ? null : stateOf(found);
  }

  /** Removes the configuration; a missing one is not an error. */
  override async remove(ref: HyperdriveRef): Promise<void> {
    await requestJson(this.fetch, {
      what: `Hyperdrive: remove ${ref.name}`,
      method: "DELETE",
      url: `${this.base()}/${ref.id}`,
      headers: this.headers(),
      accept: [404],
    });
  }

  /** The account's configurations URL. */
  private base(): string {
    return `${API}/accounts/${secretOf(this.env, "CLOUDFLARE_ACCOUNT_ID")}/hyperdrive/configs`;
  }

  /** The bearer header. */
  private headers(): Record<string, string> {
    return { authorization: `Bearer ${secretOf(this.env, "CLOUDFLARE_API_TOKEN")}` };
  }

  /** Every configuration in the account, as the API answers them. */
  private async list(): Promise<ApiConfig[]> {
    const { body } = await requestJson(this.fetch, {
      what: "Hyperdrive: list configurations",
      method: "GET",
      url: this.base(),
      headers: this.headers(),
    });
    const result = body["result"];
    return Array.isArray(result) ? (result as ApiConfig[]) : [];
  }
}
