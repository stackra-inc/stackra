/**
 * Stackra file contract:
 * Purpose: `SubscriptionsInput`, the input of `subscriptions.subscription.list`: no fields, the caller's own
 *          subscriptions.
 * Boundary: a schema class with no fields.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of `subscriptions.subscription.list`.
 *
 * @example
 * SubscriptionsInput.create(values);
 */
export class SubscriptionsInput extends Schema {}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[SubscriptionsInput, z.object({})]]);
