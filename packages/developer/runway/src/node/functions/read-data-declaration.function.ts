/**
 * Stackra file contract:
 * Purpose: `readDataDeclaration(root, options)`, the declared side of every `runway data` command (ADR 0544 decisions 5
 *          and 6): the cluster file `<clusters>/<key>.yaml` (parsed and defaulted by `parseDataCluster`) and every
 *          root runway resource with `engine: figentra-data` (its `data` block parsed by `parseDataDatabase`), for one
 *          environment, and the vault environment its logins are written to (`vaultEnvironmentOf` of the root runway's
 *          `vault` section, as `vaultLayoutOf` reads it, so `production` is `prod` where `runway vault ensure` made the
 *          folders, STA-3858).
 * Boundary: reads two kinds of YAML file and nothing else (of the root it reads the `figentra-data` resources and the
 *           `vault` section, the latter checked by `VAULT_SECTION_SCHEMA`); no value read is a secret (both files hold names only). A
 *           resource whose `data` block is invalid fails here, naming its path, so a plan never runs on half a
 *           declaration.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 5, 6; proposed, STA-3616); ADR 0525 (amendment of 2026-12-09: the vault
 *                     layout); STA-3858.
 */
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { parse } from "yaml";

import { VAULT_SECTION_SCHEMA } from "#core/constants/vault-section-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { parseDataCluster } from "#core/functions/parse-data-cluster.function";
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import { vaultEnvironmentOf } from "#core/functions/vault-environment-of.function";
import type { DataDatabase } from "#core/types/data-database.type";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { RootRunway } from "#core/types/root-runway.type";
import { DATA_CLUSTERS_FOLDER } from "#node/constants/data-clusters-folder.constant";

/**
 * The cluster `options.cluster` and the databases the root runway declares, for `options.environment`.
 *
 * @param root - the repository root (the folder holding `runway.yaml`).
 * @param options.clusters - the folder of cluster files, relative to `root` or absolute (`data` by default).
 * @param options.runway - the parsed root runway, when the caller has it. Without it the file's own `vault` section is
 *        read and checked, and nothing else of the root. The vault environment comes from that section
 *        (`production` is `prod`), the runway environment when the root declares none.
 * @throws RunwayInvalidError when the cluster file is missing or invalid, or a `figentra-data` resource is invalid.
 * @example
 * const declared = readDataDeclaration(repo, { cluster: "eu-main", environment: "production" });
 * declared.databases.map((database) => database.resource); // ["main-db"]
 * declared.vaultEnvironment; // "prod" when the root runway has a vault section
 */
export function readDataDeclaration(
  root: string,
  options: {
    readonly cluster: string;
    readonly environment: string;
    readonly clusters?: string;
    readonly runway?: RootRunway;
  },
): DataDeclaration {
  const folder = options.clusters ?? DATA_CLUSTERS_FOLDER;
  const clusterPath = join(
    isAbsolute(folder) ? folder : join(root, folder),
    `${options.cluster}.yaml`,
  );
  if (!existsSync(clusterPath))
    throw new RunwayInvalidError(clusterPath, [
      { path: "", message: `no cluster file for ${options.cluster}` },
    ]);
  const cluster = parseDataCluster(parse(readFileSync(clusterPath, "utf8")), clusterPath);
  if (cluster.key !== options.cluster)
    throw new RunwayInvalidError(clusterPath, [
      { path: "key", message: `is ${cluster.key}, not ${options.cluster}` },
    ]);
  const document = parse(readFileSync(join(root, "runway.yaml"), "utf8")) as {
    resources?: Record<string, { engine?: unknown; data?: unknown } | undefined>;
    vault?: unknown;
  } | null;
  const databases: DataDatabase[] = [];
  for (const [resource, entry] of Object.entries(document?.resources ?? {}))
    if (entry?.engine === "figentra-data")
      databases.push(
        parseDataDatabase(resource, entry.data, `runway.yaml resources.${resource}.data`),
      );
  // The vault environment is the layout's (`vaultEnvironmentOf`, which `vaultLayoutOf` reads too), as `runway vault
  // ensure` and `runway identity apply` use it. Only the `vault` section is read: the parsed root's when the caller
  // hands one in, else the file's own, checked here. The full layout is not built, so nothing else of the root (its
  // environments, targets or secrets) has to be present or valid for a data command.
  let vault = options.runway?.vault;
  if (options.runway === undefined && document?.vault !== undefined) {
    const parsed = VAULT_SECTION_SCHEMA.safeParse(document.vault);
    if (!parsed.success)
      throw new RunwayInvalidError(
        join(root, "runway.yaml"),
        parsed.error.issues.map((issue) => ({
          path: ["vault", ...issue.path].join("."),
          message: issue.message,
        })),
      );
    vault = parsed.data;
  }
  const vaultEnvironment =
    vault === undefined ? options.environment : vaultEnvironmentOf(vault, options.environment);
  return { cluster, databases, environment: options.environment, vaultEnvironment };
}
