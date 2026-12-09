/**
 * Stackra file contract:
 * Purpose: `FilesystemConfig`, the disk configuration (key `filesystem`): the `disk` driver choice runway sets per
 *          environment (`local` in dev, `s3` in preview, staging and production) and what each driver reads.
 * Boundary: a configuration class over `FilesystemOptions` whose only env map entry is `environment` (below); runway's `config.filesystem` layer sets
 *           it. A host overrides it as `class FilesystemConfig extends BaseFilesystemConfig` with `override` members
 *           only.
 *           Its env map is `environment` to `STACKRA_ENVIRONMENT`, which makes the field runtime-only (STA-2844): a
 *           deployed environment refuses the dev-only default at boot (ADR 0541 amendment of 2026-12-09, STA-3944).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 20); ADR 0146 as amended; ADR 0296 (decision 1).
 */
import { Config } from "@stackra/config";

import { FilesystemOptions } from "#core/schemas/filesystem-options.schema";

/**
 * The disk configuration.
 *
 * @example
 * import { FilesystemConfig as BaseFilesystemConfig } from "@stackra/filesystem";
 *
 * export class FilesystemConfig extends BaseFilesystemConfig {
 *   override url: string | null = "https://cdn.acme.test/files";
 * }
 */
export class FilesystemConfig extends Config({
  schema: FilesystemOptions,
  env: { environment: "STACKRA_ENVIRONMENT" },
}) {}
