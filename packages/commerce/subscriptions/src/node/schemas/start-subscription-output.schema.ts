/**
 * Stackra file contract:
 * Purpose: `StartSubscriptionOutput`, what starting answers: the subscription's id and state, and the first payment's
 *          page unless it starts with a trial.
 * Boundary: a schema class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * What starting answers.
 *
 * @example
 * StartSubscriptionOutput.create(values);
 */
export class StartSubscriptionOutput extends Schema {
  /** The new subscription's id. */
  subscriptionId!: string;

  /** Its state: `incomplete` or `trialing`. */
  status!: string;

  /** The first payment's page. */
  paymentUrl?: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    StartSubscriptionOutput,
    z.object({ subscriptionId: z.string(), status: z.string(), paymentUrl: z.url().optional() }),
  ],
]);
