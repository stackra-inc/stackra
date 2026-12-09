/**
 * Stackra file contract:
 * Purpose: `SearchOptions`, the shape of `SearchConfig`: which search driver runs.
 *          `reranker` and `recommender` set the in-region rerank and recommend endpoints and the co-occurrence table.
 *          `health` tunes `SearchHealthIndicatorDriver`, the `/readyz` probe.
 *          Each HTTP endpoint has a `timeout` (ADR 0260 amendment 2026-12-09, STA-3923).
 * Boundary: a shape class; it registers this package's own schema (`SEARCH_CONFIG_SCHEMA`) for itself when the module
 *           loads, so `buildConfig(SearchConfig)` validates with no generated file. Deploy-time values only.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 26); ADR 0305 (rule 34); ADR 0221 (decision 9: engines behind one
 *                     interface); ADR 0492 (decisions 4 and 8).
 */
import "#core/types/search-driver-names.type";

import type { DriverName } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { OUTBOUND_DEFAULTS } from "@stackra/transport";
import { Field, registerSchemas, Schema } from "@stackra/validation";

import type { SearchDriver } from "#contracts/ports/search-driver.port";
import { SEARCH_CONFIG_SCHEMA } from "#core/constants/search-config-schema.constant";

/**
 * The search settings.
 *
 * @example
 * export class SearchConfig extends BaseSearchConfig {
 *   override driver: DriverName<SearchDriver> = "memory";
 * }
 */
export class SearchOptions extends Schema {
  /**
   * The in-region embeddings endpoint `HttpEmbedderDriver` calls (an OpenAI-compatible `/embeddings` API: a model
   * served in the tenant's region, so text never leaves it). Which provider and region is runway's value per
   * environment; no credential is a field, only the name of the runtime secret that holds the token (ADR 0173).
   */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(SEARCH_CONFIG_SCHEMA.shape.embedder)
  embedder: {
    /** The endpoint base URL (`https://embed.me-central-1.acme.internal/v1`); `null` while none is configured. */
    url: string | null;
    /** The model the endpoint serves (a multilingual model that reads Arabic). */
    model: string;
    /** The vector size the model returns, which the vector index was created with. */
    dimensions: number;
    /** The secret holding the bearer token, read through `SecretStore`; `null` for an endpoint that needs none. */
    tokenSecret: string | null;
    /** The most characters one embedded passage holds; a longer row is cut into overlapping passages. */
    passageCharacters: number;
    /** The most characters of a passage's end repeated at the start of the next, under `passageCharacters`. */
    passageOverlap: number;
    /**
     * How long one embeddings call waits for the endpoint's response (`HttpEmbedderDriver`). 30 seconds, above the 10
     * of an ordinary call: a batch of 96 passages through a self-hosted model is the slow call of the three.
     */
    timeout: Duration;
  } = {
    url: null,
    model: "",
    dimensions: 1024,
    tokenSecret: null,
    passageCharacters: 2000,
    passageOverlap: 200,
    timeout: Duration.seconds(30),
  };

  /**
   * The text-embeddings-inference `/rerank` endpoint `HttpRerankerDriver` calls, in the tenant's region; no credential
   * is a field, only the name of the runtime secret that holds the token (ADR 0173).
   */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(SEARCH_CONFIG_SCHEMA.shape.reranker)
  reranker: {
    /** The endpoint base URL (`https://rerank.me-central-1.acme.internal`); `null` while none is configured. */
    url: string | null;
    /** The secret holding the bearer token, read through `SecretStore`; `null` for an endpoint that needs none. */
    tokenSecret: string | null;
    /** How many fused candidates one rerank takes. */
    topN: number;
    /** How long one rerank call waits for the endpoint's response (`HttpRerankerDriver`); a search waits behind it. */
    timeout: Duration;
  } = { url: null, tokenSecret: null, topN: 50, timeout: OUTBOUND_DEFAULTS.timeout };

  /**
   * The recommenders: `HttpRecommenderDriver` calls the `tools-recommend` image at `url`; `PostgresRecommenderDriver`
   * answers bought-together from the `cooccurrence` table (`schema.table` with the columns `item_id`, `other_id` and
   * `score`) the host keeps, and similar from the vector index.
   */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(SEARCH_CONFIG_SCHEMA.shape.recommender)
  recommender: {
    /** The `tools-recommend` base URL; `null` while none is configured. */
    url: string | null;
    /** The secret holding the bearer token, read through `SecretStore`; `null` for an endpoint that needs none. */
    tokenSecret: string | null;
    /** How many items one answer holds when the call names no limit. */
    limit: number;
    /** The co-occurrence table `schema.table`; `null` while the host keeps none, so bought-together is empty. */
    cooccurrence: string | null;
    /** How long one recommend call waits for the image's response (`HttpRecommenderDriver`). */
    timeout: Duration;
  } = {
    url: null,
    tokenSecret: null,
    limit: 10,
    cooccurrence: null,
    timeout: OUTBOUND_DEFAULTS.timeout,
  };

  /** How `SearchHealthIndicatorDriver` probes the search engine for `/readyz`. */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(SEARCH_CONFIG_SCHEMA.shape.health)
  health: {
    /** How long the probe may take. */
    timeout: Duration;
    /** Whether a failed probe fails readiness; `false` reports `degraded` instead. */
    critical: boolean;
    /** The searchable table the probe searches, `schema.table` or `table`; empty until runway names one. */
    table: string;
    /** That table's primary key column. */
    primaryKey: string;
  } = { timeout: Duration.seconds(2), critical: true, table: "", primaryKey: "id" };

  /** Which driver runs: `postgres` keeps the index in the model's own table; `memory` keeps it in the process. */
  driver: DriverName<SearchDriver> = "postgres";
}

registerSchemas([[SearchOptions, SEARCH_CONFIG_SCHEMA]]);
