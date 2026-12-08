/**
 * Stackra file contract:
 * Purpose: `CLOUDFLARE_WFP_SETTINGS_SCHEMA`, the settings of a runway's `targets.cloudflare-wfp` block: the
 *          Workers for Platforms destination (ADR 0542 amendment of 2026-12-08, STA-3622) that bundles an app's
 *          services into one Worker and uploads it into a dispatch namespace as a user Worker. It names the env vars of
 *          the account id and the API token (the token by its vault secret NAME, never a value), the dispatch
 *          namespace, the app and tenant ids (a literal, or `$NAME` for an env var the publish job sets), the script
 *          name template, extra tags, the services to bundle with their mounts, the host service, the compatibility
 *          date, the bindings (the generated service settings, plus D1 databases and plain-text vars an app
 *          declares), the outbound hook (the app gateway's URL and token bindings), the in-process domain, the tick
 *          route the crons run from (the host's scheduler ticks each app: no Cron Trigger is uploaded with a user
 *          Worker), what a consumed queue does (`refuse` until the host attaches consumers), whether Runway runs the
 *          migrations, and the smoke URL verify reads.
 * Boundary: validation only. Ids, tokens and secret values are read from the job's environment by the names here when
 *           a deploy runs (ADR 0173). Defaults are the platform's (configuration, not code): `{app}-{environment}`,
 *           `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WFP_API_TOKEN`, `stackra.internal`, `/-/tick` with `STACKRA_TICK_KEY`.
 *           At most three extra tags: Cloudflare keeps eight per script and the destination writes five of its own;
 *           an extra tag may not start with one of the destination's prefixes (`WFP_TAGS`), which it reads back.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 to 4, amendment of 2026-12-08); ADR 0352 (decision 1); ADR 0173.
 */
import { z } from "zod";

import { COMPATIBILITY_DATE_SCHEMA } from "#core/constants/compatibility-date-schema.constant";
import { KEY_SCHEMA } from "#core/constants/key-schema.constant";
import { WFP_TAGS } from "#core/constants/wfp-tags.constant";
import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";

/** An env var name the deploy job holds. */
const VAR = z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a SCREAMING_SNAKE env var name");

/** A binding name. */
const BINDING = z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a SCREAMING_SNAKE binding name");

/** An id: a literal (lower-case letters, digits, dashes) or `$NAME`, read from the job's environment. */
const REFERENCE = z
  .string()
  .regex(
    /^(?:\$[A-Z][A-Z0-9_]*|[a-z0-9][a-z0-9-]*)$/,
    "Expected a lower-case id or $NAME for an env var holding one",
  );

/** A URL: a literal `https://` URL, or `$NAME` for an env var holding one. */
const URL_REFERENCE = z
  .string()
  .regex(/^(?:\$[A-Z][A-Z0-9_]*|https:\/\/\S+)$/, "Expected an https:// URL or $NAME");

/** A folder below the repository root: relative, with no `..` segment. */
const MEMBER_PATH = z
  .string()
  .regex(
    /^(?!\/)(?!.*(^|\/)\.\.(\/|$))[A-Za-z0-9._/-]+$/,
    "Expected a folder below the repository root",
  );

/** A mount: `/`, or slash-separated path segments with no trailing slash. */
const MOUNT = z
  .string()
  .regex(
    /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/,
    'Expected "/" or a path such as "/orders"',
  );

/** A route path. */
const ROUTE = z.string().regex(/^\/[A-Za-z0-9/_.~-]*$/, "Expected a path such as /-/tick");

/** The script name template: lower-case letters, digits, dashes, `{app}`, `{tenant}` and `{environment}`. */
const SCRIPT_TEMPLATE = z
  .string()
  .regex(
    /^(?:[a-z0-9-]|\{app\}|\{tenant\}|\{environment\})+$/,
    "Expected lower-case letters, digits, dashes, {app}, {tenant} and {environment}",
  );

/**
 * An extra tag: lower-case letters, digits and dashes, under none of the destination's own prefixes (`WFP_TAGS`):
 * an extra `sha-` or `env-` tag would be read back as the commit or the owner (`current`, `wfpOwnerIssuesOf`).
 */
const TAG = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "Expected a lower-case tag")
  .refine(
    (tag) => !Object.values(WFP_TAGS).some((prefix) => tag.startsWith(prefix)),
    `Expected a tag under none of the destination's own prefixes (${Object.values(WFP_TAGS).join(", ")})`,
  );

/** The schema of a runway's `targets.cloudflare-wfp` block. */
export const CLOUDFLARE_WFP_SETTINGS_SCHEMA = z.strictObject({
  /** The env var holding the Cloudflare account id. */
  account: VAR.default("CLOUDFLARE_ACCOUNT_ID"),
  /** The vault secret NAME of the API token (Workers for Platforms edit), read from the job's environment. */
  token: VAR.default("CLOUDFLARE_WFP_API_TOKEN"),
  /** The dispatch namespace the app's script goes into (`agentic-apps`). */
  namespace: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "Expected a dispatch namespace name"),
  /** The ids the script is named and tagged by: the app's, and the tenant's when the host has tenants. */
  ids: z.strictObject({ app: REFERENCE, tenant: REFERENCE.optional() }),
  /** The script name in the namespace: a template over `{app}`, `{tenant}` and `{environment}`. */
  script: SCRIPT_TEMPLATE.default("{app}-{environment}"),
  /** Extra tags on the script, after the destination's own five. */
  tags: z.array(TAG).max(3).default([]),
  /** The services to bundle, by runway member key: the folder and the mount (default `/<key>`). */
  members: z
    .record(KEY_SCHEMA, z.strictObject({ path: MEMBER_PATH, mount: MOUNT.optional() }))
    .refine((members) => Object.keys(members).length > 0, "List a service to bundle"),
  /** The member whose folder holds the bundle entry; absent takes the first member by key. */
  host: KEY_SCHEMA.optional(),
  /** The Workers compatibility date of the script. */
  compatibilityDate: COMPATIBILITY_DATE_SCHEMA,
  /** The bindings' ids by env var: Hyperdrive, queues, buckets, KV, the Secrets Store (`name` is not used here). */
  service: WORKER_SERVICE_SETTINGS_SCHEMA.default(() => WORKER_SERVICE_SETTINGS_SCHEMA.parse({})),
  /** D1 databases the app declares, by binding: the env var holding each database id. */
  d1: z.record(BINDING, VAR).default(() => ({})),
  /** Plain-text vars, by binding: literal values (never a secret). */
  vars: z.record(BINDING, z.string().max(1024)).default(() => ({})),
  /** The outbound hook: where the app reaches the platform's app gateway, and the token it sends there. */
  outbound: z
    .strictObject({
      binding: BINDING.default("APP_SERVICES_URL"),
      url: URL_REFERENCE,
      token: z.strictObject({ binding: BINDING, secret: VAR }).optional(),
    })
    .optional(),
  /** The host suffix of the bundled services' in-process origins. */
  internalDomain: z
    .string()
    .regex(/^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/)
    .default("stackra.internal"),
  /** The tick route the platform POSTs each Cron Trigger firing to, and the secret NAME of its bearer. */
  tick: z
    .strictObject({ route: ROUTE.default("/-/tick"), secret: VAR.default("STACKRA_TICK_KEY") })
    .default(() => ({ route: "/-/tick", secret: "STACKRA_TICK_KEY" })),
  /** A queue the bundle consumes: `refuse` the deploy, or `platform` (the host attaches the consumer). */
  consumers: z.enum(["refuse", "platform"]).default("refuse"),
  /** Whether Runway runs each service's migrations over the direct URL before the upload. */
  migrate: z.boolean().default(false),
  /** The URL verify asks after the upload (`{app}`, `{tenant}`, `{environment}` filled), through the host's router. */
  verify: z
    .strictObject({
      url: z
        .string()
        .regex(/^https:\/\/\S+$/)
        .optional(),
    })
    .default(() => ({})),
});
