/**
 * Stackra file contract:
 * Purpose: `CreditBalanceView`, the caller's live credits.
 * Boundary: a schema class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The caller's live credits.
 *
 * @example
 * CreditBalanceView.create(values);
 */
export class CreditBalanceView extends Schema {
  /** The live credits left. */
  @Int({ min: 0 })
  credits!: number;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[CreditBalanceView, z.object({ credits: z.number().int().nonnegative() })]]);
