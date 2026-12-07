/**
 * Stackra file contract:
 * Purpose: `writeServicePrincipalRows(repository, members, environment, rows)`, `runway principals --write`
 *          (STA-3586): puts each receiving member's rows into its `runway.yaml` under
 *          `environments.<env>.config.identity.service_principals.principals`, the config layer
 *          `ConfigServicePrincipalsDriver` reads, and answers the files written. The rows are configuration in git: a
 *          reviewer sees who a service accepts, and gen bakes them into the service's runway config.
 * Boundary: edits only that one key of each file, through the YAML document, so comments and the rest of the file stay
 *           as written; a member with no file under its folder is refused. Rows hold no secret.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 19: runway values are the last config layer); ADR 0209 (decision 3);
 *                     STA-3565; STA-3586.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { parseDocument } from "yaml";

import { SERVICE_PRINCIPAL_SETTINGS } from "#core/constants/service-principal-settings.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ServicePrincipalRow } from "#core/types/service-principal-row.type";

/**
 * Writes the rows and answers the files written, relative to `repository`.
 *
 * @param repository - the repository root.
 * @param folders - each member's folder relative to the repository (`services/notifications`), by member key.
 * @param environment - the runway environment (`production`).
 * @param rows - each receiving member's rows.
 * @throws RunwayUnresolvedError when a receiving member has no runway.yaml.
 * @example
 * writeServicePrincipalRows(root, { notifications: "services/notifications" }, "production", rows);
 * // ["services/notifications/runway.yaml"]
 */
export function writeServicePrincipalRows(
  repository: string,
  folders: Readonly<Record<string, string>>,
  environment: string,
  rows: Readonly<Record<string, readonly ServicePrincipalRow[]>>,
): string[] {
  const written: string[] = [];
  for (const [member, list] of Object.entries(rows)) {
    const folder = folders[member];
    const file = folder === undefined ? undefined : join(folder, "runway.yaml");
    if (file === undefined || !existsSync(join(repository, file)))
      throw new RunwayUnresolvedError(
        `${member} has no runway.yaml to write its accepted callers into`,
      );
    const document = parseDocument(readFileSync(join(repository, file), "utf8"));
    document.setIn(
      ["environments", environment, "config", SERVICE_PRINCIPAL_SETTINGS.rowsConfig, "principals"],
      list.map((row) => ({ ...row })),
    );
    writeFileSync(join(repository, file), document.toString({ lineWidth: 0 }));
    written.push(file);
  }
  return written;
}
