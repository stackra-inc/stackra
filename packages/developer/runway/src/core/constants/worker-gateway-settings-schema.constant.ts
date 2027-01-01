/**
 * Stackra file contract:
 * Purpose: `WORKER_GATEWAY_SETTINGS_SCHEMA`, the `targets.cloudflare-workers.gateway` block: the product's one public
 *          API host on Workers (STA-3827), modelled on the API gateway Encore runs for the Node target. A gateway Worker
 *          written by gen owns that host and reaches each generated service Worker through a service binding; the
 *          services themselves keep no public hostname. This block holds:
 *          - whether the gateway runs (`enabled`, on by default) and the Worker's name per environment (a template
 *            over `{environment}`);
 *          - each member's route: at `/<key>` by default, another `mount`, or left out with `false`; with the limits
 *            of all its routes (`requestLimits`) and of single routes (`endpoints`, keyed `<METHOD> <path>`);
 *          - `auth`: `passthrough` (the default, the first phase's behaviour: each service verifies the credential) or
 *            `verify` (the `verifier` service's `CallAuthenticator` verifies it once and the gateway signs the caller
 *            onto the call, ADR 0209 as amended), and the job variable the signing key is read from;
 *          - `telemetry`: per-endpoint metrics and spans over OTLP and one log line per request, all on by default
 *            and sending nothing until a collector `endpoint` is set; the collector's headers secret;
 *          - `cors`: the allowed origins (none by default: preflights go to the services as before), methods,
 *            headers, exposed headers, credentials and max age;
 *          - `requestLimits`: the body cap and rate limit of every route (none by default). Not `limits`, which is
 *            the operational CPU limit every Worker setting block has (`limits.cpuMs`), the gateway's included;
 *          - the operational Worker settings a member has (`customDomains` for the API host, observability,
 *            placement, rollout...), again per environment under `environments`, where an environment may also
 *            replace the allowed origins (`cors.origins`) and the collector (`telemetry.endpoint`).
 * Boundary: validation with defaults; every value is a name, a path, a host, a number or a URL, never a secret: the
 *           signing key and the collector's headers are read from the deploy job by name. The defaults keep a
 *           gateway written before these keys behaving as it did. The checks that need the whole target block (a
 *           route naming no service member, two routes on one mount, a member keyed `gateway`, a verifier that is not
 *           routed) are `checkWorkersGateway`'s; an endpoint key naming no route of its service is refused when the
 *           gateway is written (gen's `emitGatewayWorker`).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of 2026-12-09); ADR 0519 (operational
 *                     settings in runway.yaml); STA-3827.
 */
import { z } from "zod";

import { GATEWAY_MOUNT_PATTERN } from "#core/constants/gateway-mount-pattern.constant";
import { KEY_SCHEMA } from "#core/constants/key-schema.constant";
import { WORKER_SETTINGS_SCHEMA } from "#core/constants/worker-settings-schema.constant";

/** A deploy job variable, by name. */
const VAR = z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a SCREAMING_SNAKE env var name");

/** An origin a browser sends: `https://app.example.com`, `https://*.example.com` for its subdomains, or `*`. */
const ORIGIN = z
  .string()
  .regex(
    /^(?:\*|https?:\/\/(?:\*\.)?[A-Za-z0-9.-]+(?::\d{1,5})?)$/,
    "Expected an origin such as https://app.example.com, https://*.example.com or *",
  );

/** A collector base URL (`/v1/metrics` and `/v1/traces` are added). */
const COLLECTOR = z.url({ protocol: /^https?$/ });

/** A header name, as a CORS answer lists it. */
const HEADER = z.string().regex(/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/, "Expected a header name");

/** One limit set: a body cap and a rate limit, each optional. */
const LIMITS_SCHEMA = z.strictObject({
  /** The largest request body in bytes; a larger one is answered 413 before any service is called. */
  bodyBytes: z.number().int().min(1).optional(),
  /** `requests` calls per `windowSeconds`, per verified caller (`verify` auth) or per client address. */
  rateLimit: z
    .strictObject({
      requests: z.number().int().min(1),
      windowSeconds: z.number().int().min(1),
      per: z.enum(["caller", "client"]).default("client"),
    })
    .optional(),
});

/** A route key of a service's table: `<METHOD> <path>` (`POST /invoices`, `GET /invoices/:id`). */
const ENDPOINT_KEY = z
  .string()
  .regex(
    /^(?:[A-Z]+|\*) \/[A-Za-z0-9/_.:*~-]*$/,
    "Expected <METHOD> <path>, such as POST /invoices",
  );

/** One member's route: `false` leaves it out of the gateway; otherwise its mount, `/<key>` by default, and limits. */
const ROUTE_SCHEMA = z.union([
  z.literal(false),
  z.strictObject({
    // The path prefix the service is reached under; `/` puts its own paths at the root of the API host, as Encore's
    // gateway serves every service. The mount is stripped before the service sees the path.
    mount: z
      .string()
      .regex(
        GATEWAY_MOUNT_PATTERN,
        "Expected a mount such as /billing: slash-separated path segments",
      )
      .optional(),
    /** The limits of every route of the service, over the gateway's. */
    requestLimits: LIMITS_SCHEMA.optional(),
    /** The limits of single routes, over the service's. */
    endpoints: z.record(ENDPOINT_KEY, LIMITS_SCHEMA).optional(),
  }),
]);

/** A Worker name template over `{environment}` (and `{member}`, which is `gateway`). */
const NAME_TEMPLATE = z
  .string()
  .regex(
    /^(?:[a-z0-9-]|\{member\}|\{environment\})+$/,
    "Expected lower-case letters, digits, dashes, {member} and {environment}",
  );

/** How the gateway authenticates. */
const AUTH_SCHEMA = z.strictObject({
  /** `passthrough`: every service verifies the credential itself. `verify`: verified once, the caller signed on. */
  mode: z.enum(["passthrough", "verify"]).default("passthrough"),
  /** The routed service whose `CallAuthenticator` verifies (and whose rate-limit store counts); the first by default. */
  verifier: KEY_SCHEMA.optional(),
  /**
   * The deploy job variable the gateway's `STACKRA_EDGE_SIGNING_KEYS` secret is read from: the services' edge
   * signing keys, newest first. Needed by `verify` and by any rate limit.
   */
  signingKeys: VAR.default("STACKRA_EDGE_SIGNING_KEYS"),
});

/** What the gateway records for each request. */
const TELEMETRY_SCHEMA = z.strictObject({
  /** Per-endpoint request count, latency histogram and error count, over OTLP. */
  metrics: z.boolean().default(true),
  /** One span per request continuing the caller's W3C trace, over OTLP. */
  traces: z.boolean().default(true),
  /** One JSON log line per request (Workers Logs). */
  logs: z.boolean().default(true),
  /** The share of successful requests logged; a 4xx or 5xx is always logged. */
  logSampleRate: z.number().min(0).max(1).default(1),
  /** The OTLP collector's base URL; none sends nothing. */
  endpoint: COLLECTOR.optional(),
  /** The deploy job variable the collector's `OTEL_EXPORTER_OTLP_HEADERS` secret is read from, when it needs one. */
  headersSecret: VAR.optional(),
});

/** How the gateway answers browsers. */
const CORS_SCHEMA = z.strictObject({
  /** The allowed origins; none leaves CORS to the services, as before. */
  origins: z.array(ORIGIN).default(() => []),
  methods: z
    .array(z.string().regex(/^[A-Z]+$/, "Expected an upper-case method"))
    .default(() => ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]),
  headers: z
    .array(HEADER)
    .default(() => [
      "authorization",
      "content-type",
      "idempotency-key",
      "stackra-on-behalf-of",
      "x-request-id",
      "traceparent",
      "tracestate",
    ]),
  exposeHeaders: z
    .array(HEADER)
    .default(() => [
      "x-request-id",
      "x-stackra-version",
      "stackra-scope",
      "retry-after",
      "ratelimit-limit",
      "ratelimit-remaining",
      "ratelimit-reset",
    ]),
  /** Whether a browser may send cookies and `Authorization`; then `*` is answered with the origin itself. */
  credentials: z.boolean().default(false),
  maxAgeSeconds: z.number().int().min(0).default(600),
});

/** One environment's entry: its operational settings, and the origins and collector it replaces. */
const ENVIRONMENT_SCHEMA = WORKER_SETTINGS_SCHEMA.extend({
  cors: z.strictObject({ origins: z.array(ORIGIN) }).optional(),
  telemetry: z.strictObject({ endpoint: COLLECTOR }).optional(),
});

/** The gateway block of `targets.cloudflare-workers`. */
export const WORKER_GATEWAY_SETTINGS_SCHEMA = WORKER_SETTINGS_SCHEMA.extend({
  /** Whether the gateway runs; on by default. Off, a service is reached from outside only with `public: true`. */
  enabled: z.boolean().default(true),
  /** The gateway Worker's name in each environment. Prefix it with the product so two products never share one. */
  name: NAME_TEMPLATE.default("gateway-{environment}"),
  /** Per member key: its mount and limits, or `false` to leave it out. A generated service not listed is at `/<key>`. */
  routes: z.record(KEY_SCHEMA, ROUTE_SCHEMA).default(() => ({})),
  /** How the gateway authenticates; `passthrough` by default. */
  auth: AUTH_SCHEMA.default(() => AUTH_SCHEMA.parse({})),
  /** What it records per request; on by default, sent once a collector is set. */
  telemetry: TELEMETRY_SCHEMA.default(() => TELEMETRY_SCHEMA.parse({})),
  /** How it answers browsers; no origins by default. */
  cors: CORS_SCHEMA.default(() => CORS_SCHEMA.parse({})),
  /** The body cap and rate limit of every route; none by default (`limits` is the Worker's CPU limit). */
  requestLimits: LIMITS_SCHEMA.default(() => ({})),
  /** Per environment: the operational settings (its `customDomains`, the API host, above all), origins, collector. */
  environments: z.record(KEY_SCHEMA, ENVIRONMENT_SCHEMA).optional(),
});
