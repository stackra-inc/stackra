/**
 * Stackra file contract:
 * Purpose: `declaredSpecs`, the specs of every valid database a declaration places on its cluster in its environment;
 *          an invalid one is left for `planData` to report (ADR 0544 decision 8). Each spec's vault root is in the
 *          declaration's vault environment (`prod` for `production`, STA-3858).
 * Boundary: pure; reads the declaration only.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 8; proposed, STA-3616); STA-3858.
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { dataSpecsOf } from "#core/functions/data-specs-of.function";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { DataSpecs } from "#core/types/data-specs.type";

/**
 * The specs of every valid database `declared` places on its cluster in its environment; an invalid one is left for
 * `planData` to report.
 *
 * @example
 * for (const specs of declaredSpecs(declared)) console.log(specs.database.database);
 */
export function declaredSpecs(declared: DataDeclaration): DataSpecs[] {
  const found: DataSpecs[] = [];
  for (const database of declared.databases) {
    if (database.cluster[declared.environment] !== declared.cluster.key) continue;
    try {
      found.push(
        dataSpecsOf(declared.cluster, database, declared.environment, declared.vaultEnvironment),
      );
    } catch (error) {
      if (!(error instanceof RunwayInvalidError)) throw error;
    }
  }
  return found;
}
