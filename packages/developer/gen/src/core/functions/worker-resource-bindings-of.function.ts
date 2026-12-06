/**
 * Stackra file contract:
 * Purpose: `workerResourceBindingsOf`, the rows of `WORKER_RESOURCE_BINDINGS` a Workers service selects (its Runway
 *          values set the row's `selectedBy` field to its driver in at least one Workers environment), each with the
 *          binding name the first environment that sets one names, else the row's fallback.
 * Boundary: pure. The database row counts only for a service that uses a database (`usesDatabase`), so a service with
 *           no model never gets a Hyperdrive binding however its values read. One binding per row: the binding is a code
 *           fact of the one entry every environment shares.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 3).
 */
import { WORKER_RESOURCE_BINDINGS } from "#core/constants/worker-resource-bindings.constant";
import { usesDatabase } from "#core/functions/uses-database.function";
import { workerConfigValues } from "#core/functions/worker-config-values.function";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerResourceBinding } from "#core/types/worker-resource-binding.type";

/**
 * The selected binding rows of `ir` with their binding names; none without a Workers target.
 *
 * @param ir - the member read by discovery, with its Workers target and Runway values.
 * @example
 * workerResourceBindingsOf(ir); // [{ row: <hyperdrive row>, binding: "HYPERDRIVE" }]
 */
export function workerResourceBindingsOf(
  ir: MemberIR,
): { readonly row: WorkerResourceBinding; readonly binding: string }[] {
  if (ir.workers === undefined) return [];
  return WORKER_RESOURCE_BINDINGS.filter(
    (row) =>
      (row.facts !== "database" || usesDatabase(ir)) &&
      workerConfigValues(ir, row.selectedBy).includes(row.driver),
  ).map((row) => ({
    row,
    binding:
      workerConfigValues(ir, row.binding.field).find(
        (value): value is string => typeof value === "string" && value !== "",
      ) ?? row.binding.fallback,
  }));
}
