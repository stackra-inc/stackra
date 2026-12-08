/**
 * Stackra file contract:
 * Purpose: `DATA_DATABASE_SCHEMA`, the strict schema of one database's `data` block (ADR 0544 decision 6): the
 *          logical `database` and its `nameTemplate`, the `cluster` per environment, the `region` pin, `schemas`,
 *          `extensionsSchema`, `searchPath`, `locale`, the per-kind `roles` overrides, `extensions`, the database's
 *          `connectionLimit`, the PgBouncer `pool`, `backup.logicalDays`, `deletionProtection`, `hyperdrive`, the
 *          `vault` project and path root, and `rotation` days per role. A field left out takes
 *          `DATA_DEFAULTS.database`.
 * Boundary: internal; `parseDataDatabase` is its reader. It refuses (ADR 0544 "Enforcement"):
 *           `hyperdrive.caching: true` (the literal `false` only, ADR 0542 decision 3); an extension outside
 *           `PostgresExtension`; any role field outside the profile (strict objects, so no `superuser`,
 *           `bypassrls` or membership of Pigsty's shared `dbrole_*` roles can be declared); an `icu` locale without
 *           its locale name. Whether each extension is in its cluster's allowlist, and whether `region` is its
 *           cluster's, needs the cluster file: `planData` checks both. The `vault` block holds names only.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 6, 7, 9, 10, 15; proposed, STA-3616); ADR 0542 (decision 3); ADR 0473
 *                     (decision 2: the pool budget); ADR 0231.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import { PoolMode } from "#core/enums/pool-mode.enum";
import { PostgresExtension } from "#core/enums/postgres-extension.enum";
import { RegionKey } from "#core/enums/region-key.enum";

/** The database defaults, for brevity below. */
const D = DATA_DEFAULTS.database;

/** A lower-case name: an environment or a cluster key. */
const NAME = z.string().regex(/^[a-z][a-z0-9-]*$/, "Expected a lower-case name");

/** A Postgres identifier Runway creates: lower case, so it is never quoted. */
const IDENTIFIER = z
  .string()
  .regex(/^[a-z_][a-z0-9_]{0,40}$/, "Expected a lower-case identifier of at most 41 characters");

/** A Postgres duration a role setting takes: `0` (off) or a number with its unit. */
const DURATION = z
  .string()
  .regex(/^(0|[1-9][0-9]*(ms|s|min|h|d))$/, "Expected 0 or a duration such as 30s, 5min");

/** An approved extension's SQL name. */
const EXTENSION_NAME = z.enum(
  Enum.values(PostgresExtension) as [PostgresExtension, ...PostgresExtension[]],
  { error: "Expected an approved extension (ADR 0160; PostgresExtension)" },
);

/** One login role's overrides of the role profile. */
const LOGIN_ROLE = z.strictObject({
  enabled: z.boolean().optional(),
  connectionLimit: z.int().min(-1).optional(),
  statementTimeout: DURATION.optional(),
  lockTimeout: DURATION.optional(),
  idleInTransactionTimeout: DURATION.optional(),
  transactionTimeout: DURATION.optional(),
  rotateDays: z.int().min(1).max(365).optional(),
});

/** Days between rotations, per login role. */
const ROTATION_DAYS = z.int().min(1).max(365).optional();

/** One database's `data` block. */
export const DATA_DATABASE_SCHEMA = z
  .strictObject({
    database: IDENTIFIER,
    nameTemplate: z
      .string()
      .regex(/\{database\}/, "The template must hold {database}")
      .default(D.nameTemplate),
    cluster: z
      .record(NAME, NAME)
      .refine((map) => Object.keys(map).length > 0, "Name a cluster for at least one environment"),
    region: z.enum(Enum.values(RegionKey) as [RegionKey, ...RegionKey[]]),
    schemas: z
      .array(IDENTIFIER)
      .min(1)
      .default(() => [...D.schemas]),
    extensionsSchema: IDENTIFIER.default(D.extensionsSchema),
    searchPath: z.array(IDENTIFIER).optional(),
    locale: z
      .strictObject({
        provider: z.enum(["libc", "icu"]).default("libc"),
        locale: z.string().min(1).optional(),
      })
      .prefault({}),
    roles: z
      .strictObject({
        migrator: LOGIN_ROLE.optional(),
        app: LOGIN_ROLE.optional(),
        hd: LOGIN_ROLE.optional(),
        ro: LOGIN_ROLE.optional(),
        analytics: LOGIN_ROLE.extend({ schemas: z.array(IDENTIFIER).optional() }).optional(),
      })
      .prefault({}),
    extensions: z
      .array(
        z.union([
          EXTENSION_NAME,
          z.strictObject({ name: EXTENSION_NAME, version: z.string().min(1).optional() }),
        ]),
      )
      .default(() => []),
    connectionLimit: z.int().min(-1).optional(),
    pool: z
      .strictObject({
        mode: z
          .enum(Enum.values(PoolMode) as [PoolMode, ...PoolMode[]])
          .default(PoolMode.Transaction),
        size: z.int().positive().optional(),
      })
      .prefault({}),
    backup: z.strictObject({ logicalDays: z.int().min(1).max(365).optional() }).prefault({}),
    deletionProtection: z.boolean().default(D.deletionProtection),
    hyperdrive: z
      .strictObject({
        enabled: z.boolean().default(D.hyperdrive.enabled),
        originConnectionLimit: z.int().min(1).max(200).default(D.hyperdrive.originConnectionLimit),
        caching: z
          .literal(false, {
            error:
              "Hyperdrive caching is refused: row-level security reads app.scope_id (ADR 0542 decision 3)",
          })
          .default(false),
      })
      .prefault({}),
    vault: z.strictObject({
      project: NAME,
      path: z
        .string()
        .regex(/^\/[a-z0-9/_-]*$/, "Expected an absolute vault path (/runtime/data/main-db)"),
    }),
    rotation: z
      .strictObject({
        migrator: ROTATION_DAYS,
        app: ROTATION_DAYS,
        hd: ROTATION_DAYS,
        ro: ROTATION_DAYS,
        analytics: ROTATION_DAYS,
      })
      .prefault({}),
  })
  .superRefine((block, context) => {
    if (block.locale.provider === "icu" && block.locale.locale === undefined)
      context.addIssue({
        code: "custom",
        path: ["locale", "locale"],
        message: "An icu locale needs its locale name (en-US-x-icu)",
      });
    const names = block.extensions.map((entry) => (typeof entry === "string" ? entry : entry.name));
    if (new Set(names).size !== names.length)
      context.addIssue({
        code: "custom",
        path: ["extensions"],
        message: "An extension is listed twice",
      });
  });
