/**
 * Stackra file contract:
 * Purpose: `PREVIEW_DATABASE_SCHEMA`, the preview environment's `shared.database` keys: `from` (`seed-pack` by default,
 *          or `branch` for a copy-on-write branch of staging), the seed `profile` (`minimal`, `demo` or `test`), and
 *          the `branch` block (`provider: "neon"`, either a Neon `project` id or a `cluster` key referencing a Neon
 *          data cluster, and optional `parent` branch).
 * Boundary: looseObject on `shared.database` so the server-sizing keys (`class`, `multiAz`, …) pass through; strict on
 *           `branch` so a typo or an unknown provider fails `runway validate` before a deploy runs. The Neon API key is
 *           `neonctl`'s own login or the referenced cluster's `apiKey` variable name, never a runway value.
 * Runtime: isomorphic
 * Governing contract: ADR 0238 (decision 1), ADR 0296 (decision 2: the root runway), ADR 0190 (seed-pack profiles).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { PreviewDatabaseSource } from "#core/enums/preview-database-source.enum";

/** The seed-pack profiles `stackra seed-pack --profile` loads (ADR 0190). */
const PROFILES = ["minimal", "demo", "test"] as const;

/** The preview keys of the preview environment's `shared.database`, defaults applied. */
export const PREVIEW_DATABASE_SCHEMA = z
  .looseObject({
    from: z
      .enum(
        Enum.values(PreviewDatabaseSource) as [PreviewDatabaseSource, ...PreviewDatabaseSource[]],
      )
      .default(PreviewDatabaseSource.SeedPack),
    profile: z.enum(PROFILES).default("demo"),
    branch: z
      .strictObject({
        provider: z.literal("neon"),
        project: z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]*$/, "Expected a Neon project id")
          .optional(),
        cluster: z
          .string()
          .regex(/^[a-z][a-z0-9-]*$/, "Expected a lower-case Neon data cluster key")
          .optional(),
        parent: z.string().min(1).optional(),
      })
      .refine((branch) => branch.project !== undefined || branch.cluster !== undefined, {
        path: ["project"],
        message: "Name either a Neon project id or a Neon data cluster key",
      })
      .optional(),
  })
  .refine(
    (database) => database.from !== PreviewDatabaseSource.Branch || database.branch !== undefined,
    {
      path: ["branch"],
      message: "Name the Neon project (or cluster) and parent branch a preview branches from",
    },
  );
