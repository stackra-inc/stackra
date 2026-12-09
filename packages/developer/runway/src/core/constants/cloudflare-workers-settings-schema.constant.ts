/**
 * Stackra file contract:
 * Purpose: `CLOUDFLARE_WORKERS_SETTINGS_SCHEMA`, the `targets.cloudflare-workers` block the `cloudflare-workers`
 *          provider reads: each Worker member by key, with its folder, the deploy kind it ships under, the placeholder
 *          binding ids it swaps for real ones, its D1 databases, its plain vars (each must be set at deploy; an
 *          `optionalVars` name may be empty, STA-3696) and secrets (names), its smoke checks (an HTTPS URL, with a bearer read from a variable); a secret may read its value
 *          from another variable. `versionProof` says how its smoke proves the version that answered (STA-2786):
 *          the `x-stackra-version` header on every answer (the default) or the `/-/version` route.
 *          A member also names a `preset`, may override any operational Worker setting (`WORKER_SETTINGS_SCHEMA`) and
 *          override it again per environment (`environments`);
 *          the target reads `compatibilityDate` and `defaults` (ADR 0519). Other keys (the old `workflows`) pass through.
 *          A member with a `service` block (`WORKER_SERVICE_SETTINGS_SCHEMA`, ADR 0542) is a generated Stackra service:
 *          its kind defaults to `services`, it keeps no hand-written `wrangler.jsonc` (its bindings are rendered from
 *          gen's facts) and, with no `smoke` of its own, its smoke checks are the service probes on its Custom Domains.
 *          A `services` member is private behind the product's API gateway (`gateway`, `WORKER_GATEWAY_SETTINGS_SCHEMA`,
 *          STA-3827) unless it says `public: true` with a `publicReason`: the escape hatch for a service that must keep
 *          its own public host. Which settings a private member may not have is `checkWorkersGateway`'s, not this
 *          schema's, so a runway written before the gateway still parses for `stackra dev` and the Workers export.
 * Boundary: internal; names only. Values (ids, vars, secrets) come from the deploy job's environment, never runway.yaml.
 *           A var or secret named in `WORKER_RESERVED_VARIABLES` (`STACKRA_WORKER_PLATFORM`, `STACKRA_WORKER_DEV_RUN`, `STACKRA_DEV_ISSUER_KEYS`)
 *           is refused.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 1), ADR 0284 (Workers members), ADR 0173 (names in git, values never), ADR 0519; STA-1988;
 *                     STA-2786; ADR 0542 (decision 2: a generated service member; amendment of 2026-12-09: the gateway);
 *                     STA-3827.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { COMPATIBILITY_DATE_SCHEMA } from "#core/constants/compatibility-date-schema.constant";
import { KEY_SCHEMA } from "#core/constants/key-schema.constant";
import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
import { WORKER_SETTINGS_SCHEMA } from "#core/constants/worker-settings-schema.constant";
import { SECRET_NAMES_SCHEMA } from "#core/constants/secret-names-schema.constant";
import { WORKER_GATEWAY_SETTINGS_SCHEMA } from "#core/constants/worker-gateway-settings-schema.constant";
import { WORKER_RESERVED_VARIABLES } from "#core/constants/worker-reserved-variables.constant";
import { DeployKind } from "#core/enums/deploy-kind.enum";
import { WorkerPreset } from "#core/enums/worker-preset.enum";
import { WorkerVersionProof } from "#core/enums/worker-version-proof.enum";

/** A folder below the repository root: relative, with no `..` segment. */
const MEMBER_PATH_SCHEMA = z
  .string()
  .regex(
    /^(?!\/)(?!.*(^|\/)\.\.(\/|$))[A-Za-z0-9._/-]+$/,
    "Expected a folder below the repository root",
  );

/** An environment variable of the deploy job. */
const VARIABLE_SCHEMA = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]*$/, "Expected a SCREAMING_SNAKE variable");

/** Whether `names` holds none of the names a deployed Worker may not be given (`WORKER_RESERVED_VARIABLES`). */
const noReserved = (names: readonly string[]): boolean =>
  !names.some((name) => WORKER_RESERVED_VARIABLES.includes(name));

/** The refusal of a reserved name, naming the names and why. */
const RESERVED_MESSAGE = `${WORKER_RESERVED_VARIABLES.join(", ")} are set only by a local tool: a deployed Worker given one would read as a developer machine or a local dev run, or take dev sign-in tokens`;

/** One smoke check: an HTTPS URL that must answer 2xx, with an optional bearer read from a variable. */
const SMOKE_SCHEMA = z.strictObject({
  url: z.url({ protocol: /^https$/ }),
  bearer: VARIABLE_SCHEMA.optional(),
});

/** One Worker member, before the kind default that depends on `service`. */
const MEMBER_FIELDS_SCHEMA = WORKER_SETTINGS_SCHEMA.extend({
  environments: z.record(KEY_SCHEMA, WORKER_SETTINGS_SCHEMA).optional(),
  preset: z.enum(Enum.values(WorkerPreset) as [WorkerPreset, ...WorkerPreset[]]).optional(),
  path: MEMBER_PATH_SCHEMA,
  kind: z.enum(Enum.values(DeployKind) as [DeployKind, ...DeployKind[]]).default(DeployKind.Web),
  ids: z.record(VARIABLE_SCHEMA, z.string().min(8)).default({}),
  d1: z.array(z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "Expected a D1 database name")).default([]),
  // A reserved name (`STACKRA_WORKER_PLATFORM`) is refused: the environment rule must stay fail-closed.
  vars: SECRET_NAMES_SCHEMA.refine(noReserved, RESERVED_MESSAGE).default([]),
  // Vars where empty is a real value (`REGISTRY_READ_ONLY`: empty is writable); a `vars` name must be set (STA-3696).
  optionalVars: SECRET_NAMES_SCHEMA.refine(noReserved, RESERVED_MESSAGE).default([]),
  // A list reads each secret from its own variable; a map names it (`TURBO_CACHE_TOKEN: TURBO_TOKEN`).
  secrets: z
    .union([
      SECRET_NAMES_SCHEMA.transform((names) =>
        Object.fromEntries(names.map((name) => [name, name])),
      ),
      z.record(VARIABLE_SCHEMA, VARIABLE_SCHEMA),
    ])
    .refine((secrets) => noReserved(Object.keys(secrets)), RESERVED_MESSAGE)
    .default({}),
  smoke: z.array(SMOKE_SCHEMA).default([]),
  // How the smoke proves which version answered; every deploy step asserts it is the version under test.
  versionProof: z
    .enum(Enum.values(WorkerVersionProof) as [WorkerVersionProof, ...WorkerVersionProof[]])
    .default(WorkerVersionProof.Header),
  // A generated Stackra service on Workers (ADR 0542): its bindings come from gen's facts and these settings.
  service: WORKER_SERVICE_SETTINGS_SCHEMA.optional(),
  // The escape hatch from the product gateway (STA-3827): a `services` member keeps a public host of its own only
  // with `public: true` and the reason, which reviews read; `checkWorkersGateway` refuses one without the other.
  public: z.boolean().default(false),
  publicReason: z
    .string()
    .trim()
    .min(10, "Say why this service needs its own public host")
    .optional(),
});

/** One Worker member: a member with a `service` block and no `kind` ships under `services`. */
const MEMBER_SCHEMA = z.preprocess(
  (value) =>
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "service" in value &&
    !("kind" in value)
      ? { ...value, kind: DeployKind.Services }
      : value,
  MEMBER_FIELDS_SCHEMA,
);

/** The schema of a runway's `targets.cloudflare-workers` block. */
export const CLOUDFLARE_WORKERS_SETTINGS_SCHEMA = z.looseObject({
  compatibilityDate: COMPATIBILITY_DATE_SCHEMA.optional(),
  defaults: WORKER_SETTINGS_SCHEMA.optional(),
  // The product's one public API host (STA-3827); on by default, so it parses to its defaults when absent.
  gateway: WORKER_GATEWAY_SETTINGS_SCHEMA.default(() => WORKER_GATEWAY_SETTINGS_SCHEMA.parse({})),
  members: z
    .record(KEY_SCHEMA, MEMBER_SCHEMA)
    .refine((members) => Object.keys(members).length > 0, "List a member"),
});
