/**
 * Stackra file contract:
 * Purpose: `NEON_CLUSTER_SCHEMA`, the strict schema of a managed Neon Postgres cluster file (`driver: "neon"`):
 *          `project`, `region` / `neonRegion`, `jurisdiction`, `branch`, `pgVersion`, optional `computeUnits` and
 *          `suspendTimeout`, `apiKey` (by secret NAME), optional `orgId`, `extensions.allowlist`, and
 *          `deletionProtection`.
 * Boundary: internal; composed into `DATA_CLUSTER_SCHEMA`. Refuses any self-hosted field via `z.strictObject`.
 *           `apiKey` is always a job variable NAME, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 5); ADR 0238 (decision 1); ADR 0354; ADR 0173.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import { NEON_REGION_FOR_KEY } from "#core/constants/neon-region-for-key.constant";
import { REGION_PRESETS } from "#core/constants/region-presets.constant";
import { PostgresExtension } from "#core/enums/postgres-extension.enum";
import { RegionKey } from "#core/enums/region-key.enum";

const D = DATA_DEFAULTS.cluster;
const NAME = z.string().regex(/^[a-z][a-z0-9-]*$/, "Expected a lower-case name (eu-neon)");
const SECRET_NAME = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]*$/, "Expected the name of a job variable (NEON_API_KEY)");
const ALLOWED_EXTENSION = z.string().regex(/^[a-z][a-z0-9_-]*(@[0-9][0-9A-Za-z.]*)?$/);

/** Managed Neon Postgres cluster (ADR 0238, ADR 0544). */
export const NEON_CLUSTER_SCHEMA = z
  .strictObject({
    key: NAME,
    driver: z.literal("neon"),
    project: z.string().min(1, "Expected a Neon project id or name"),
    region: z.enum(Enum.values(RegionKey) as [RegionKey, ...RegionKey[]]),
    neonRegion: z
      .string()
      .regex(
        /^(aws|azure)-[a-z0-9-]+$/,
        "Expected a Neon region id (aws-eu-central-1, aws-us-east-1)",
      )
      .optional(),
    jurisdiction: z.string().regex(/^[a-z]{2}$/),
    branch: z.string().min(1).default("main"),
    pgVersion: z
      .union([z.int().min(14).max(18), z.string().regex(/^[0-9]+$/)])
      .transform((value) => Number(value))
      .pipe(z.int().min(14).max(18))
      .default(17),
    computeUnits: z
      .strictObject({
        min: z.number().min(0.25).max(56).default(0.25),
        max: z.number().min(0.25).max(56).default(2),
      })
      .refine((cu) => cu.min <= cu.max, {
        path: ["max"],
        message: "computeUnits.max must be greater than or equal to computeUnits.min",
      })
      .optional(),
    suspendTimeout: z.int().min(-1).default(300),
    apiKey: SECRET_NAME.default("NEON_API_KEY"),
    orgId: z.string().min(1).optional(),
    extensions: z
      .strictObject({
        allowlist: z.array(ALLOWED_EXTENSION).default(() => [...D.extensions.allowlist]),
      })
      .prefault({}),
    deletionProtection: z.boolean().default(D.deletionProtection),
  })
  .superRefine((cluster, context) => {
    const issue = (path: (string | number)[], message: string): void =>
      context.addIssue({ code: "custom", path, message });
    const preset = REGION_PRESETS[cluster.region];
    if (preset.jurisdiction !== cluster.jurisdiction)
      issue(
        ["jurisdiction"],
        `Region ${cluster.region} keeps data in ${preset.jurisdiction}, not ${cluster.jurisdiction}`,
      );
    if (cluster.neonRegion === undefined && NEON_REGION_FOR_KEY[cluster.region] === undefined)
      issue(
        ["neonRegion"],
        `Region ${cluster.region} has no default Neon region; set neonRegion explicitly (for example aws-eu-central-1)`,
      );
    const approved = new Set<string>(Enum.values(PostgresExtension));
    for (const [index, entry] of cluster.extensions.allowlist.entries()) {
      const name = entry.split("@")[0] ?? entry;
      if (!approved.has(name))
        issue(
          ["extensions", "allowlist", index],
          `${name} is not an approved extension (ADR 0160)`,
        );
    }
  });
