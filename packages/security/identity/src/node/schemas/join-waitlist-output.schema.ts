/**
 * Stackra file contract:
 * Purpose: `JoinWaitlistOutput`, what `identity.waitlist_entry.join@1` answers: only that the join arrived
 *          (STA-3546).
 * Boundary: a shape class in its own file. The same answer for a new, a waiting and an admitted email, so a caller
 *           cannot learn who is on the waitlist; no id and no status. It registers its schema when the module loads
 *           (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3546.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The join's receipt.
 *
 * @example
 * return JoinWaitlistOutput.create({ received: true });
 */
export class JoinWaitlistOutput extends Schema {
  /** Always true: the join arrived. */
  received!: boolean;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[JoinWaitlistOutput, z.object({ received: z.boolean() })]]);
