/**
 * Stackra file contract:
 * Purpose: `SubscriptionIdInput`, the input of the actions on one subscription (resume): its id.
 * Boundary: a schema class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of the actions on one subscription (resume).
 *
 * @example
 * SubscriptionIdInput.create(values);
 */
export class SubscriptionIdInput extends Schema {
  /** The subscription's id; the path parameter. */
  subscriptionId!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[SubscriptionIdInput, z.object({ subscriptionId: z.string().min(1).max(64) })]]);
