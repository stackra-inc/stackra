/**
 * Stackra file contract:
 * Purpose: `SEARCH_CONFIG_SCHEMA`, the zod schema this package ships for `SearchConfig` (exported as `SearchConfig$`):
 *          which driver runs, and the embedder (with the passage size the chunker cuts to).
 *          `reranker` and `recommender` configure `HttpRerankerDriver`, `HttpRecommenderDriver` and
 *          `PostgresRecommenderDriver`.
 *          The `health` field tunes `SearchHealthIndicatorDriver` for `/readyz`.
 *          Each HTTP endpoint (`embedder`, `reranker`, `recommender`) has a `timeout`: how long one call waits for the
 *          endpoint's response headers (ADR 0260 amendment 2026-12-09, STA-3923).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults and a host's generated `SearchConfig$` can `.extend` it. The default equals `SearchOptions`'
 *           initializer (tested). No credential: the Postgres driver uses the service's own database connection.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0173 (no secret values in config:
 *                     the embedder token is a secret name); ADR 0404; ADR 0492 (decisions 4 and 8).
 */
import { Duration } from "@stackra/contracts";
import { isOutboundTimeout, OUTBOUND_DEFAULTS } from "@stackra/transport";
import { z } from "zod";

import { HEALTH_CHECK_SCHEMA } from "#core/constants/health-check-schema.constant";
import { SEARCH_DRIVERS } from "#core/constants/search-drivers.constant";

/**
 * A call timeout: a `Duration` above zero and at most five minutes (`isOutboundTimeout`), so a wrong value fails at
 * boot. The default is the one the endpoint's options class initializes (tested equal).
 */
const timeout = (fallback: Duration) =>
  z
    .custom<Duration>(isOutboundTimeout, {
      message: "timeout is a Duration above zero and up to 5 minutes, such as PT10S",
    })
    .default(fallback);

/**
 * Embedding a batch of up to 96 passages of 2000 characters through a self-hosted multilingual model is the one slow
 * call of the three, so it gets 30 seconds, not the 10 of an ordinary call; a hang still ends there.
 */
const EMBEDDER_TIMEOUT = Duration.seconds(30);

/** The shipped `SearchConfig$`. */
export const SEARCH_CONFIG_SCHEMA = z.object({
  driver: z.enum(SEARCH_DRIVERS).default("postgres"),
  embedder: z
    .object({
      url: z.url().nullable().default(null),
      model: z.string().default(""),
      dimensions: z.number().int().min(1).max(16_000).default(1024),
      tokenSecret: z
        .string()
        .regex(/^[A-Z][A-Z0-9_]*$/)
        .nullable()
        .default(null),
      passageCharacters: z.number().int().min(100).max(100_000).default(2000),
      passageOverlap: z.number().int().min(0).max(10_000).default(200),
      timeout: timeout(EMBEDDER_TIMEOUT),
    })
    .refine((embedder) => embedder.passageOverlap < embedder.passageCharacters, {
      path: ["passageOverlap"],
      message: "passageOverlap is under passageCharacters",
    })
    .default(() => ({
      url: null,
      model: "",
      dimensions: 1024,
      tokenSecret: null,
      passageCharacters: 2000,
      passageOverlap: 200,
      timeout: EMBEDDER_TIMEOUT,
    })),
  reranker: z
    .object({
      url: z.url().nullable().default(null),
      tokenSecret: z
        .string()
        .regex(/^[A-Z][A-Z0-9_]*$/)
        .nullable()
        .default(null),
      topN: z.number().int().min(1).max(1000).default(50),
      timeout: timeout(OUTBOUND_DEFAULTS.timeout),
    })
    .default(() => ({
      url: null,
      tokenSecret: null,
      topN: 50,
      timeout: OUTBOUND_DEFAULTS.timeout,
    })),
  recommender: z
    .object({
      url: z.url().nullable().default(null),
      tokenSecret: z
        .string()
        .regex(/^[A-Z][A-Z0-9_]*$/)
        .nullable()
        .default(null),
      limit: z.number().int().min(1).max(100).default(10),
      cooccurrence: z
        .string()
        .regex(/^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)?$/)
        .nullable()
        .default(null),
      timeout: timeout(OUTBOUND_DEFAULTS.timeout),
    })
    .default(() => ({
      url: null,
      tokenSecret: null,
      limit: 10,
      cooccurrence: null,
      timeout: OUTBOUND_DEFAULTS.timeout,
    })),
  health: HEALTH_CHECK_SCHEMA,
});
