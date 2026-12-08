/**
 * Stackra file contract:
 * Purpose: `dataDatabaseName(database, environment)`, the live name of a declared database in one environment: its
 *          `nameTemplate` with `{database}` and `{environment}` replaced (`pay_main_production`). Role names are
 *          `dataRoleName`'s, and the managed mark is `dataManagedComment`'s and `isDataManaged`'s (ADR 0544 decision 8).
 * Boundary: pure. A `-` in an environment name becomes `_`, so every name stays an unquoted identifier. A name too
 *           long for its longest login alternate (`<db>_analytics_b`, Postgres's 63-byte limit) is refused rather
 *           than cut, because a cut name could collide.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 6; proposed, STA-3616).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { DataDatabase } from "#core/types/data-database.type";

/** The longest suffix a role adds to the database name. */
const LONGEST_ROLE_SUFFIX = "_analytics_b".length;

/** Postgres's identifier limit, in bytes (names here are ASCII). */
const MAX_IDENTIFIER = 63;

/**
 * The live database name.
 *
 * @throws RunwayInvalidError when the name is not a lower-case identifier or leaves no room for its role names.
 * @example
 * dataDatabaseName({ database: "pay", nameTemplate: "{database}_{environment}", … }, "production"); // "pay_production"
 */
export function dataDatabaseName(
  database: Pick<DataDatabase, "database" | "nameTemplate" | "resource">,
  environment: string,
): string {
  const name = database.nameTemplate
    .replaceAll("{database}", database.database)
    .replaceAll("{environment}", environment.replaceAll("-", "_"));
  if (!/^[a-z_][a-z0-9_]*$/.test(name) || name.length + LONGEST_ROLE_SUFFIX > MAX_IDENTIFIER)
    throw new RunwayInvalidError(`resources.${database.resource}.data`, [
      {
        path: "nameTemplate",
        message: `${name} must be a lower-case identifier of at most ${MAX_IDENTIFIER - LONGEST_ROLE_SUFFIX} characters`,
      },
    ]);
  return name;
}
