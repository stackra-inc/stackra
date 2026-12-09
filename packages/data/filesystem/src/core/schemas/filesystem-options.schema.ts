/**
 * Stackra file contract:
 * Purpose: `FilesystemOptions`, the shape of `FilesystemConfig`: which disk runs, where the local disk keeps its files,
 *          the base URL public files are served from, the S3/R2 bucket and the
 *          GCS bucket.
 *          `health` tunes `FilesystemHealthIndicatorDriver`, the `/readyz` probe.
 * Boundary: a shape class; it registers this package's own schema (`FILESYSTEM_CONFIG_SCHEMA`) for itself when the
 *           module loads, so `buildConfig(FilesystemConfig)` validates with no generated file. `s3` and `gcs` are nested
 *           objects a host override replaces whole, merging the base value explicitly. Deploy-time values only; no credential.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 26); ADR 0305 (rule 34); ADR 0234 (decision 7).
 */
import "#core/types/file-system-driver-names.type";

import type { DriverName } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { Field, registerSchemas, Schema } from "@stackra/validation";

import type { FileSystem } from "#contracts/ports/file-system.port";
import { FILESYSTEM_CONFIG_SCHEMA } from "#core/constants/filesystem-config-schema.constant";

/**
 * The disk settings.
 *
 * @example
 * export class FilesystemConfig extends BaseFilesystemConfig {
 *   override disk: DriverName<FileSystem> = "s3";
 *   override s3 = { ...this.s3, bucket: "acme-files", region: "auto", endpoint: "https://acct.r2.cloudflarestorage.com" };
 * }
 */
export class FilesystemOptions extends Schema {
  /** The S3-compatible bucket of the `s3` disk: AWS S3, Cloudflare R2 or MinIO. */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(FILESYSTEM_CONFIG_SCHEMA.shape.s3)
  s3: {
    /** The bucket name; required by the `s3` disk. */
    bucket: string;
    /** The signing region; `auto` for R2. */
    region: string;
    /** The endpoint of a non-AWS store (R2, MinIO); `null` for AWS. */
    endpoint: string | null;
    /** Path-style addressing (`<endpoint>/<bucket>/<key>`), which MinIO needs. */
    forcePathStyle: boolean;
    /**
     * How long one S3 request may sit without data before the client gives up (`awsClientOptions`, ADR 0260 amendment
     * 2026-12-09); 60 seconds. It is above the 10 of an ordinary call because a server-side copy of a large range is
     * quiet for a while before S3 answers. The `guard_duty` scanner of @stackra/media reads it too.
     */
    timeout: Duration;
  } = {
    bucket: "",
    region: "us-east-1",
    endpoint: null,
    forcePathStyle: false,
    timeout: Duration.seconds(60),
  };

  /** The Google Cloud Storage bucket of the `gcs` disk (the in-country GCP environments, ADR 0354). */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(FILESYSTEM_CONFIG_SCHEMA.shape.gcs)
  gcs: {
    /** The bucket name; required by the `gcs` disk. */
    bucket: string;
    /** The project the client bills to; `null` reads it from the environment's credentials. */
    projectId: string | null;
  } = { bucket: "", projectId: null };

  /** The Encore bucket of the `encore_bucket` disk, one the generated Encore app declares (STA-2935). */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(FILESYSTEM_CONFIG_SCHEMA.shape.encore)
  encore: {
    /** The key of its `.bucket.ts` class (`catalogue.product_images`); empty for the only bucket declared. */
    bucket: string;
  } = { bucket: "" };

  /** The R2 bucket binding of the `r2` disk on the Workers target (ADR 0542). */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(FILESYSTEM_CONFIG_SCHEMA.shape.r2)
  r2: {
    /** The R2 binding name in the Worker's wrangler config. */
    binding: string;
    /** `s3` signs temporary and upload URLs with the S3-compatible API (the `s3` settings); `none` refuses them. */
    presign: "none" | "s3";
    /**
     * The names of the secrets `presign: s3` signs with (the bucket's S3 API token): the same names the `s3` disk's
     * credential chain reads, so one secret pair serves both targets. Names only; the values stay in the secret store.
     */
    credentials: { accessKeyId: string; secretAccessKey: string };
  } = {
    binding: "FILES",
    presign: "none",
    credentials: { accessKeyId: "AWS_ACCESS_KEY_ID", secretAccessKey: "AWS_SECRET_ACCESS_KEY" },
  };

  /** How `FilesystemHealthIndicatorDriver` probes the disk for `/readyz`. */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(FILESYSTEM_CONFIG_SCHEMA.shape.health)
  health: {
    /** How long the probe may take. */
    timeout: Duration;
    /** Whether a failed probe fails readiness; `false` reports `degraded` instead. */
    critical: boolean;
    /** The path the probe asks the disk about; it need not exist. */
    path: string;
  } = { timeout: Duration.seconds(2), critical: true, path: ".health" };

  /** Which driver runs; names are the driver file prefixes. `memory` is safe everywhere and keeps nothing. */
  disk: DriverName<FileSystem> = "memory";

  /**
   * The local disk's folder, resolved against the working directory; the Electron disk's, under `userData`; the Expo
   * disk's, under the app's documents folder.
   */
  root = "storage";

  /** The base URL public files are served from (a CDN or the static route); `null` when the disk is private. */
  url: string | null = null;
}

registerSchemas([[FilesystemOptions, FILESYSTEM_CONFIG_SCHEMA]]);
