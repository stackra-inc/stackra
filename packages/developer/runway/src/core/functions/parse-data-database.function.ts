/**
 * Stackra file contract:
 * Purpose: `parseDataDatabase(resource, block, source?)`, the one check of a database's `data` block against
 *          `DATA_DATABASE_SCHEMA`: answers the `DataDatabase` (every `DATA_DEFAULTS` value filled, plus the resource
 *          key), or throws naming every invalid path.
 * Boundary: a parsed value in, a parsed value out. The resource key must be the root runway's resource key; it names
 *           the database's secrets (`dataSecretNames`).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 6 and "Enforcement"; proposed, STA-3616).
 */
import { DATA_DATABASE_SCHEMA } from "#core/constants/data-database-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { issuesOf } from "#core/functions/issues-of.function";
import type { DataDatabase } from "#core/types/data-database.type";

/** A resource key: lower case, starting with a letter. */
const RESOURCE = /^[a-z][a-z0-9_-]*$/;

/**
 * The parsed database.
 *
 * @param resource - the root runway's resource key (`main-db`).
 * @param block - the resource's `data` block.
 * @param source - the file path or a description, for the error.
 * @throws RunwayInvalidError naming every invalid path (`hyperdrive.caching: true`, an unapproved extension, an
 *         unknown role field, …).
 * @example
 * const main = parseDataDatabase("main-db", root.resources["main-db"].data, "runway.yaml");
 */
export function parseDataDatabase(
  resource: string,
  block: unknown,
  source = `resources.${resource}.data`,
): DataDatabase {
  if (!RESOURCE.test(resource))
    throw new RunwayInvalidError(source, [
      { path: "", message: `${resource} is not a resource key` },
    ]);
  const result = DATA_DATABASE_SCHEMA.safeParse(block);
  if (!result.success) throw new RunwayInvalidError(source, issuesOf(result.error));
  return { ...result.data, resource };
}
