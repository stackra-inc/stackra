/**
 * Stackra file contract:
 * Purpose: `AdmitWaitlistEntryInput`, what `identity.waitlist_entry.admit@1` takes: the entry to let in (STA-3546).
 * Boundary: a shape class in its own file. It holds the record id only, so the panel places Admit on the row, on the
 *           View page and in the bulk bar, with no form. It registers its schema when the module loads (STA-339
 *           replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); ADR 0164 (placement by
 *                     input); STA-3546.
 */
import type { PublicId } from "@stackra/contracts";
import { publicId, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * An entry to admit.
 *
 * @example
 * AdmitWaitlistEntryInput.create({ entryId: "wle_01J…" });
 */
export class AdmitWaitlistEntryInput extends Schema {
  /** The entry's public id; the path parameter. */
  entryId!: PublicId<"wle">;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[AdmitWaitlistEntryInput, z.object({ entryId: publicId("wle") })]]);
