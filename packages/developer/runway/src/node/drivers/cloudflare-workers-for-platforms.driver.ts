/**
 * Stackra file contract:
 * Purpose: `CloudflareWorkersForPlatformsDriver`, the `cloudflare` driver of the `WorkersForPlatforms` port: the
 *          user Workers of a dispatch namespace through the Cloudflare API v4
 *          (`/accounts/{account}/workers/dispatch/namespaces/{namespace}/scripts/{script}`): GET the script, its tags
 *          and its settings (the Durable Object classes it binds); PUT a multipart upload (the `metadata` part and one
 *          part per module); PUT the tags; PUT one secret; DELETE the script (`force=true`, so its bindings go with it).
 * Boundary: the account id and the API token are given to `connect`, read by the provider from the job's
 *           environment by name; the token travels only in the `Authorization` header, never in a URL, an argument or
 *           a message. A refusal throws `RunwayUnresolvedError` with the status, the method, the path and Cloudflare's
 *           own error messages, which carry no request body. A 404 on a read or a delete answers "none". Every request
 *           times out after `RunwayConfig.uploadTimeout` (`request_timed_out`). The `send` function is injectable, so a test fakes the API.
 * Runtime: node
 * Governing contract: ADR 0542 (amendment of 2026-12-08); ADR 0263 (a driver per port); ADR 0173; ADR 0260 (amendment
 *                     2026-12-09, STA-3923).
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { WorkersForPlatforms } from "#core/ports/workers-for-platforms.port";
import type { WfpScript } from "#core/types/wfp-script.type";
import type { WfpScriptUpload } from "#core/types/wfp-script-upload.type";
import { PROVIDER_TIMEOUTS } from "#node/constants/provider-timeouts.constant";
import { providerFetch } from "#node/functions/provider-fetch.function";

/** The Cloudflare API's base URL. */
const API = "https://api.cloudflare.com/client/v4";

/** A Cloudflare account id. */
const ACCOUNT = /^[0-9a-f]{32}$/;

/** The JSON envelope every Cloudflare API answer carries. */
interface Envelope {
  readonly success?: boolean;
  readonly errors?: readonly { readonly message?: string }[];
  readonly result?: unknown;
}

/** Whether `value` is a plain object. */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The user Workers of dispatch namespaces, through the Cloudflare API.
 *
 * @example
 * const api = CloudflareWorkersForPlatformsDriver.connect(env.CLOUDFLARE_ACCOUNT_ID, env.CLOUDFLARE_WFP_API_TOKEN);
 * await api.script("agentic-apps", "shop-42-production"); // { id, tags: ["app-shop-42", …], classes: [] }
 */
export class CloudflareWorkersForPlatformsDriver extends Driver(WorkersForPlatforms) {
  /** The Cloudflare account id, set by `connect`. */
  private account = "";

  /** The API token, set by `connect`; it travels only in the `Authorization` header. */
  private token = "";

  /**
   * The HTTP call: `outboundFetch` bounded by `RunwayConfig.uploadTimeout` (60 s, a Worker bundle upload being the
   * largest request a runway sends) unless a test fakes it through `connect`.
   */
  private send: (url: string, init: RequestInit) => Promise<Response> = providerFetch(
    "runway.cloudflare_wfp_api",
    PROVIDER_TIMEOUTS.upload,
  );

  /**
   * The driver for one account. A factory, not constructor parameters: the container builds drivers with class-typed
   * parameters only, and the account and token are values read from the job's environment by name.
   *
   * @param account - the Cloudflare account id.
   * @param token - the API token, read by name from the job's environment.
   * @param send - the HTTP call; the timed `outboundFetch` of `send` above unless a test fakes it.
   * @throws RunwayUnresolvedError when the account id is not 32 hex characters or the token is empty.
   */
  static connect(
    account: string,
    token: string,
    send?: (url: string, init: RequestInit) => Promise<Response>,
  ): CloudflareWorkersForPlatformsDriver {
    if (!ACCOUNT.test(account))
      throw new RunwayUnresolvedError("the Cloudflare account id is not 32 hex characters");
    if (token === "") throw new RunwayUnresolvedError("the Cloudflare API token is empty");
    const driver = new CloudflareWorkersForPlatformsDriver();
    driver.account = account;
    driver.token = token;
    if (send !== undefined) driver.send = send;
    return driver;
  }

  /** Reads the script, its tags and the classes its Durable Object bindings run; `null` when there is none. */
  override async script(namespace: string, name: string): Promise<WfpScript | null> {
    const base = this.scriptPath(namespace, name);
    const found = await this.call("GET", base, undefined, true);
    if (found === undefined) return null;
    const script = isRecord(found) && isRecord(found["script"]) ? found["script"] : {};
    const tags = await this.call("GET", `${base}/tags`, undefined, true);
    const settings = await this.call("GET", `${base}/settings`, undefined, true);
    const bindings =
      isRecord(settings) && Array.isArray(settings["bindings"]) ? settings["bindings"] : [];
    return {
      id: typeof script["id"] === "string" ? script["id"] : name,
      ...(typeof script["etag"] === "string" ? { etag: script["etag"] } : {}),
      tags: Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === "string") : [],
      ...(typeof script["migration_tag"] === "string"
        ? { migrationTag: script["migration_tag"] }
        : {}),
      classes: bindings
        .filter(
          (binding): binding is Record<string, unknown> =>
            isRecord(binding) && binding["type"] === "durable_object_namespace",
        )
        .map((binding) => binding["class_name"])
        .filter((value): value is string => typeof value === "string"),
    };
  }

  /** Uploads the metadata and the modules as one multipart request, replacing the script whole. */
  override async upload(
    namespace: string,
    name: string,
    upload: WfpScriptUpload,
  ): Promise<WfpScript> {
    const form = new FormData();
    form.set(
      "metadata",
      new Blob([JSON.stringify(upload.metadata)], { type: "application/json" }),
      "metadata.json",
    );
    for (const module of upload.modules)
      form.set(
        module.name,
        new Blob([new Uint8Array(module.content)], { type: module.type }),
        module.name,
      );
    const result = await this.call("PUT", this.scriptPath(namespace, name), form);
    const script = isRecord(result) ? result : {};
    return {
      id: typeof script["id"] === "string" ? script["id"] : name,
      ...(typeof script["etag"] === "string" ? { etag: script["etag"] } : {}),
      tags: [...upload.metadata.tags],
      ...(upload.metadata.migrations === undefined
        ? {}
        : { migrationTag: upload.metadata.migrations.new_tag }),
      classes: upload.metadata.bindings
        .filter((binding) => binding.type === "durable_object_namespace")
        .map((binding) => (binding.type === "durable_object_namespace" ? binding.class_name : "")),
    };
  }

  /** Replaces the script's tags. */
  override async tag(namespace: string, name: string, tags: readonly string[]): Promise<void> {
    await this.call("PUT", `${this.scriptPath(namespace, name)}/tags`, JSON.stringify(tags));
  }

  /** Writes one secret of the script; its text is sent once and never kept. */
  override async secret(
    namespace: string,
    name: string,
    secret: { readonly name: string; readonly text: string },
  ): Promise<void> {
    await this.call(
      "PUT",
      `${this.scriptPath(namespace, name)}/secrets`,
      JSON.stringify({ name: secret.name, text: secret.text, type: "secret_text" }),
    );
  }

  /** Removes the script and its bindings; answers whether there was one. */
  override async remove(namespace: string, name: string): Promise<boolean> {
    const result = await this.call(
      "DELETE",
      `${this.scriptPath(namespace, name)}?force=true`,
      undefined,
      true,
    );
    return result !== undefined;
  }

  /** The path of one script of `namespace`. */
  private scriptPath(namespace: string, name: string): string {
    return `/accounts/${this.account}/workers/dispatch/namespaces/${encodeURIComponent(namespace)}/scripts/${encodeURIComponent(name)}`;
  }

  /**
   * One API call; answers the envelope's `result`, or `undefined` for a 404 when `missingIsNone`.
   *
   * @throws RunwayUnresolvedError for any other refusal, naming the status, method, path and Cloudflare's messages.
   */
  private async call(
    method: string,
    path: string,
    body?: FormData | string,
    missingIsNone = false,
  ): Promise<unknown> {
    // A driver the container built without `connect` has no account: refuse before any request.
    if (this.account === "")
      throw new RunwayUnresolvedError(
        "the Cloudflare driver has no account: build it with connect()",
      );
    const headers: Record<string, string> = { authorization: `Bearer ${this.token}` };
    if (typeof body === "string") headers["content-type"] = "application/json";
    const response = await this.send(`${API}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body }),
    });
    if (response.status === 404 && missingIsNone) return undefined;
    // A body that is not JSON (a proxy's error page) reads as an empty envelope.
    let envelope: Envelope;
    try {
      envelope = (await response.json()) as Envelope;
    } catch {
      envelope = {};
    }
    if (!response.ok || envelope.success === false) {
      const messages = (envelope.errors ?? [])
        .map((error) => error.message)
        .filter((message): message is string => typeof message === "string" && message !== "");
      throw new RunwayUnresolvedError(
        `Cloudflare answered ${response.status} to ${method} ${path.split("?")[0] ?? path}${messages.length === 0 ? "" : `: ${messages.join("; ")}`}`,
      );
    }
    // A DELETE answers `result: null`; it still means the script was there.
    return envelope.result ?? null;
  }
}
