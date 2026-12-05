/**
 * Stackra file contract:
 * Purpose: `releaseBlockers(report)`, the slots a production release or a store submission refuses (decision D6):
 *          every slot of the declared families that Stackra makes or copies and that is still made from a Stackra
 *          placeholder. The Stackra marks may not name a product, so any made slot that would ship one counts, not
 *          only the platform's required ones.
 * Boundary: pure. Dev, preview and staging only warn (the doctor's Brand group); the caller decides which.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6); ADR 0024 (decision 2).
 */
import { SlotMake } from "#contracts/enums/slot-make.enum";
import { SlotState } from "#contracts/enums/slot-state.enum";
import type { AssetReport } from "#contracts/types/asset-report.type";
import type { AssetSlotRow } from "#contracts/types/asset-slot-row.type";

/**
 * The rows a production release refuses.
 *
 * @example
 * const blockers = releaseBlockers(await assetReport("."));
 * if (blockers.length > 0) process.exitCode = 1;
 */
export function releaseBlockers(report: AssetReport): AssetSlotRow[] {
  return report.rows.filter(
    (row) =>
      (row.make === SlotMake.Derived || row.make === SlotMake.Copied) &&
      row.state === SlotState.Placeholder,
  );
}
