/**
 * Stackra file contract:
 * Purpose: `HttpRecommenderDriver`, a `Recommender` that calls the `tools-recommend` image (implicit ALS over a tenant's
 *          interactions) in the tenant's region (`search.recommender.url`), which replaces the Postgres answers for a
 *          tenant whose interactions passed the threshold in settings.
 * Boundary: posts `{ tenant, item, kind, limit }` to `<url>/recommend` (`kind` is `similar` or `bought_together`) and
 *           reads `[{ id, score }]`, best first, the item itself dropped. `tenant` is the call's own scope node id (`options.scope`,
 *           the session's, never input) and required, since the image keeps one model per tenant. The bearer token is read
 *           at call time from the runtime's `SecretStore` under the secret name `tokenSecret` (ADR 0173); the value is
 *           never logged, kept or put in an error. Every call goes through `outboundFetch` with
 *           `search.recommender.timeout` (10 s by default), so a hung image ends as `request_timed_out`; an error status
 *           becomes a catalogued refusal through `requireOk` (`upstream_failed`, retryable, for a 5xx or 429;
 *           `upstream_refused` otherwise). A recommend call is a `POST` without an `Idempotency-Key`, so it is sent once.
 * Runtime: node
 * Governing contract: ADR 0492 (decision 8: the `tools-recommend` image behind the `Recommender` port); ADR 0354; ADR 0173;
 *                     ADR 0294 (decisions 16 and 17); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import type { Duration } from "@stackra/contracts";
import { outboundFetch, requireOk } from "@stackra/transport";

import type { SearchConfig } from "#config/search.config";
import { Recommender } from "#contracts/ports/recommender.port";
import type { RecommendOptions } from "#contracts/types/recommend-options.type";
import type { Recommendation } from "#contracts/types/recommendation.type";

/** The two answers the image gives, as it names them. */
type Kind = "similar" | "bought_together";

/** One item of the image's answer. */
interface RecommendReply {
  readonly id?: unknown;
  readonly score?: unknown;
}

/**
 * Recommends through the image.
 *
 * @example
 * // runway.yaml: config.search.recommender: { url: https://recommend.sa.internal, tokenSecret: SEARCH_RECOMMENDER_TOKEN }
 */
export class HttpRecommenderDriver extends Driver(Recommender) {
  private readonly url: string;

  /** How long one recommend call waits for the image's response. */
  private readonly timeout: Duration;

  /** The name of the secret holding the bearer token; `null` for an endpoint that needs none. */
  private readonly tokenSecret: string | null;

  /** How many items one answer holds when the call names no limit. */
  private readonly limit: number;

  /** Where the token is read from at call time. */
  private readonly secrets: SecretStore;

  /**
   * @param config - the endpoint, token secret name and default limit (`recommender`).
   * @param secrets - the runtime's secret store.
   * @throws TypeError when no endpoint is configured.
   */
  constructor(config: SearchConfig, secrets: SecretStore) {
    super();
    const { url, tokenSecret, limit, timeout } = config.recommender;
    if (url === null) throw new TypeError("The http recommender needs `search.recommender.url`");
    this.url = url.replace(/\/+$/, "");
    this.tokenSecret = tokenSecret;
    this.limit = limit;
    this.timeout = timeout;
    this.secrets = secrets;
  }

  /** The items closest to `itemId`. */
  similar(itemId: string, options: RecommendOptions = {}): Promise<readonly Recommendation[]> {
    return this.ask("similar", itemId, options);
  }

  /** The items bought together with `itemId`. */
  boughtTogether(
    itemId: string,
    options: RecommendOptions = {},
  ): Promise<readonly Recommendation[]> {
    return this.ask("bought_together", itemId, options);
  }

  /**
   * One call to the image.
   *
   * @throws RangeError for a limit that is not a whole number from 1, or an answer that is not `{ id, score }` items.
   * @throws TypeError when the call names no scope.
   * @throws RequestTimedOutError when the image does not answer within `search.recommender.timeout`.
   * @throws UpstreamUnreachableError when the image cannot be reached.
   * @throws UpstreamFailedError when the image answers a 5xx or 429 (retryable), `UpstreamRefusedError` for any other 4xx.
   * @throws Error when a token secret is named but not bound.
   */
  private async ask(
    kind: Kind,
    item: string,
    options: RecommendOptions,
  ): Promise<readonly Recommendation[]> {
    const limit = options.limit ?? this.limit;
    if (!Number.isInteger(limit) || limit < 1)
      throw new RangeError(`A recommendation limit is a whole number from 1, got ${limit}`);
    if (options.scope === undefined)
      throw new TypeError("The http recommender answers for a scope: pass `options.scope`");
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (this.tokenSecret !== null) {
      const token = this.secrets.get(this.tokenSecret);
      if (token === undefined || token === "")
        throw new Error(`The recommender token secret ${this.tokenSecret} is not bound`);
      headers["authorization"] = `Bearer ${token}`;
    }
    const response = await requireOk(
      await outboundFetch(`${this.url}/recommend`, {
        name: "search.recommender",
        timeout: this.timeout,
        method: "POST",
        headers,
        body: JSON.stringify({ tenant: options.scope.id, item, kind, limit }),
      }),
    );
    const reply = (await response.json()) as readonly RecommendReply[];
    return reply
      .map((entry) => {
        if (
          typeof entry.id !== "string" ||
          typeof entry.score !== "number" ||
          !Number.isFinite(entry.score)
        )
          throw new RangeError("The recommender answered an item that is not { id, score }");
        return { id: entry.id, score: entry.score };
      })
      .filter((entry) => entry.id !== item)
      .slice(0, limit);
  }
}
