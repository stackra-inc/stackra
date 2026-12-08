/**
 * Stackra file contract:
 * Purpose: `CreditBalanceInput`, the input of `subscriptions.credit.balance`: no fields, the caller's own balance.
 * Boundary: a schema class with no fields.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3541.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * The input of `subscriptions.credit.balance`.
 *
 * @example
 * CreditBalanceInput.create(values);
 */
export class CreditBalanceInput extends Schema {}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[CreditBalanceInput, z.object({})]]);
