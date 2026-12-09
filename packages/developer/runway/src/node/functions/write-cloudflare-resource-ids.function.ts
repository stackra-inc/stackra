/**
 * Stackra file contract:
 * Purpose: `writeCloudflareResourceIds(root, report)`, the record of an applied `runway resources` run: the deploy job
 *          variables it answered (bucket names, KV namespace ids) and each resource with its id, written to
 *          `<root>/.stackra/runway/cloudflare-resources.<env>.json` (`CLOUDFLARE_RESOURCES_FILE`), where
 *          `cloudflareResourceEnvOf` reads them back for the Workers deploy.
 * Boundary: writes one file under the gitignored `.stackra/`; names and ids only, never a secret. A variable already in
 *           the file and not answered this run is kept, so a run over one member never drops another's id.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 3); ADR 0091; STA-3856.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { CLOUDFLARE_RESOURCES_FILE } from "#node/constants/cloudflare-resources-file.constant";
import { cloudflareResourceEnvOf } from "#node/functions/cloudflare-resource-env-of.function";
import type { CloudflareResourcesReport } from "#node/types/cloudflare-resources-report.type";

/**
 * Records `report` for its environment and answers the file's path.
 *
 * @param root - the repository root.
 * @param report - an applied run's report (`provisionCloudflareResources`).
 * @example
 * writeCloudflareResourceIds(root, report); // "<root>/.stackra/runway/cloudflare-resources.staging.json"
 */
export function writeCloudflareResourceIds(
  root: string,
  report: CloudflareResourcesReport,
): string {
  const folder = join(root, CLOUDFLARE_RESOURCES_FILE.folder);
  const path = join(folder, CLOUDFLARE_RESOURCES_FILE.name(report.environment));
  const variables = { ...cloudflareResourceEnvOf(root, report.environment), ...report.variables };
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    path,
    `${JSON.stringify(
      {
        version: CLOUDFLARE_RESOURCES_FILE.version,
        environment: report.environment,
        variables,
        resources: report.resources
          .filter((outcome) => outcome.state === "created" || outcome.state === "exists")
          .map(({ kind, name, id }) => ({ kind, name, ...(id === undefined ? {} : { id }) })),
      },
      null,
      2,
    )}\n`,
  );
  return path;
}
