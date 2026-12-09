/**
 * Stackra file contract:
 * Purpose: `FILESYSTEM_CONFIG_SCHEMA`, the zod schema this package ships for `FilesystemConfig` (exported as
 *          `FilesystemConfig$`): the disk, the local root, the public base URL, the S3/R2 bucket and the
 *          Google Cloud Storage bucket, the Encore bucket and the R2 binding of the Workers target (with the names of the
 *          secrets its S3-compatible presigning reads, ADR 0542).
 *          The `health` field tunes `FilesystemHealthIndicatorDriver` for `/readyz`.
 * Boundary: the stand-in for what gen writes for this package. Every field and every nested field has a default, so
 *           `.parse({})` gives the full defaults, `.shape.s3.parse(undefined)` gives the nested default and a host's
 *           generated `FilesystemConfig$` extends it with `Base$.shape.<field>.unwrap().default(...)`. The defaults
 *           equal `FilesystemOptions`' initializers (tested). No credential is a field: the S3 driver reads the AWS
 *           credential chain (`AWS_ACCESS_KEY_ID`, an instance role), which runway syncs from SOPS,
 *           and the GCS driver reads Application Default Credentials (workload identity on GCP); `r2.credentials`
 *           holds secret names only, which the `r2` disk reads from the secret store when it presigns.
 *           A deployed environment (`environment`, from `STACKRA_ENVIRONMENT` only, STA-2844) refuses `disk` `memory`
 *           through `refuseDevOnly` of @stackra/config, so boot fails with `ConfigInvalidError` naming the field (ADR
 *           0541 amendment of 2026-12-09, STA-3944).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0173 (no secret values in config);
 *                     ADR 0542 (the `r2` disk).
 */
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { z } from "zod";

import { FILE_SYSTEM_DISKS } from "#core/constants/file-system-disks.constant";
import { HEALTH_CHECK_SCHEMA } from "#core/constants/health-check-schema.constant";

/** The shipped `FilesystemConfig$`. */
export const FILESYSTEM_CONFIG_SCHEMA = z
  .object({
    disk: z.enum(FILE_SYSTEM_DISKS).default("memory"),
    root: z.string().min(1).default("storage"),
    url: z.url().nullable().default(null),
    s3: z
      .object({
        bucket: z.string().default(""),
        region: z.string().min(1).default("us-east-1"),
        endpoint: z.url().nullable().default(null),
        forcePathStyle: z.boolean().default(false),
      })
      .default(() => ({ bucket: "", region: "us-east-1", endpoint: null, forcePathStyle: false })),
    gcs: z
      .object({
        bucket: z.string().default(""),
        projectId: z.string().min(1).nullable().default(null),
      })
      .default(() => ({ bucket: "", projectId: null })),
    encore: z
      .object({
        bucket: z
          .string()
          .regex(/^(?:[a-z][a-z0-9]*(?:_[a-z0-9]+)*\.[a-z][a-z0-9]*(?:_[a-z0-9]+)*)?$/)
          .default(""),
      })
      .default(() => ({ bucket: "" })),
    r2: z
      .object({
        binding: z
          .string()
          .regex(/^[A-Z][A-Z0-9_]*$/)
          .default("FILES"),
        presign: z.enum(["none", "s3"]).default("none"),
        credentials: z
          .object({
            accessKeyId: z
              .string()
              .regex(/^[A-Z][A-Z0-9_]*$/)
              .default("AWS_ACCESS_KEY_ID"),
            secretAccessKey: z
              .string()
              .regex(/^[A-Z][A-Z0-9_]*$/)
              .default("AWS_SECRET_ACCESS_KEY"),
          })
          .default(() => ({
            accessKeyId: "AWS_ACCESS_KEY_ID",
            secretAccessKey: "AWS_SECRET_ACCESS_KEY",
          })),
      })
      .default(() => ({
        binding: "FILES",
        presign: "none" as const,
        credentials: { accessKeyId: "AWS_ACCESS_KEY_ID", secretAccessKey: "AWS_SECRET_ACCESS_KEY" },
      })),
    health: HEALTH_CHECK_SCHEMA,
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("filesystem", {
      disk: {
        why: "keeps files in one process and loses them on restart",
        select: "s3, gcs, r2, local or encore_bucket",
      },
    }),
  );
