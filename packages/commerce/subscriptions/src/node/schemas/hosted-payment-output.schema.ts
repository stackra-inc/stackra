/**
 * Stackra file contract:
 * Purpose: `HostedPaymentOutput`, a hosted page to send the customer to, and its payment reference.
 * Boundary: a schema class.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * A hosted page to send the customer to, and its payment reference.
 *
 * @example
 * HostedPaymentOutput.create(values);
 */
export class HostedPaymentOutput extends Schema {
  /** The payment's reference. */
  reference!: string;

  /** The provider's page. */
  url!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[HostedPaymentOutput, z.object({ reference: z.string(), url: z.url() })]]);
