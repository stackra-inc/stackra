/**
 * Stackra file contract:
 * Purpose: `FILESYSTEM_CONFIG_SCHEMA`, the zod schema this package ships for `FilesystemConfig` (exported as
 *          `FilesystemConfig$`): the disk, the local root, the public base URL, the S3/R2 bucket and the
 *          Google Cloud Storage bucket, the Encore bucket and the R2 binding of the Workers target (with the names of the
 *          secrets its S3-compatible presigning reads, ADR 0542).
 *          The `health` field tunes `FilesystemHealthIndicatorDriver` for `/readyz`. The `s3` field carries the `timeout`
 *          of every request of an AWS SDK client built on it (ADR 0260 amendment 2026-12-09, STA-3923).
 * Boundary: the stand-in for what gen writes for this package. Every field and every nested field has a default, so
 *           `.parse({})` gives the full defaults, `.shape.s3.parse(undefined)` gives the nested default and a host's
 *           generated `FilesystemConfig$` extends it with `Base$.shape.<field>.unwrap().default(...)`. The defaults
 *           equal `FilesystemOptions`' initializers (tested). No credential is a field: the S3 driver reads the AWS
 *           credential chain (`AWS_ACCESS_KEY_ID`, an instance role), which runway syncs from SOPS,
 *           and the GCS driver reads Application Default Credentials (workload identity on GCP); `r2.credentials`
 *           holds secret names only, which the `r2` disk reads from the secret store when it presigns.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0173 (no secret values in config);
 *                     ADR 0542 (the `r2` disk); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { isOutboundTimeout } from "@stackra/transport";
import { z } from "zod";

import { FILE_SYSTEM_DISKS } from "#core/constants/file-system-disks.constant";
import { HEALTH_CHECK_SCHEMA } from "#core/constants/health-check-schema.constant";

/**
 * How long one S3 request may sit without data before the SDK gives up: 60 seconds, above the 10 of an ordinary call.
 * Multipart parts of 8 MiB and server-side `UploadPartCopy` of ranges up to 512 MiB are quiet for a while before S3
 * answers, so 10 seconds would cut a healthy large copy; a hung connection still ends in a minute.
 */
const S3_TIMEOUT = Duration.seconds(60);

/** The shipped `FilesystemConfig$`. */
export const FILESYSTEM_CONFIG_SCHEMA = z.object({
  disk: z.enum(FILE_SYSTEM_DISKS).default("memory"),
  root: z.string().min(1).default("storage"),
  url: z.url().nullable().default(null),
  s3: z
    .object({
      bucket: z.string().default(""),
      region: z.string().min(1).default("us-east-1"),
      endpoint: z.url().nullable().default(null),
      forcePathStyle: z.boolean().default(false),
      timeout: z
        .custom<Duration>(isOutboundTimeout, {
          message: "timeout is a Duration above zero and up to 5 minutes, such as PT60S",
        })
        .default(S3_TIMEOUT),
    })
    .default(() => ({
      bucket: "",
      region: "us-east-1",
      endpoint: null,
      forcePathStyle: false,
      timeout: S3_TIMEOUT,
    })),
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
});
