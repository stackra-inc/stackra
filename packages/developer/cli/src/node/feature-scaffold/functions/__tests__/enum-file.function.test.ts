/**
 * Stackra file contract:
 * Purpose: unit tests of `enumFile`: an `enum(<a>|<b>)` field becomes its `Enum.of` file at the path its type import
 *          names, each code a PascalCase case with its doc, and the type of the same name; any other field has none
 *          (STA-3474).
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 26); ADR 0231.
 */
import { describe, expect, it } from "@stackra/testing";

import { enumFile } from "#node/feature-scaffold/functions/enum-file.function";
import { parseFields } from "#node/feature-scaffold/functions/parse-fields.function";

/** The model the fields belong to. */
const OWNER = { module: "orders", className: "Order", stem: "order" };

describe(enumFile, () => {
  it("writes the Enum.of file of an enum field where its import points", () => {
    const [field] = parseFields("payment_state:enum(not_paid|paid)", OWNER);
    const file = field === undefined ? undefined : enumFile(field, "order");

    expect(file?.path).toBe("src/modules/orders/enums/order-payment-state.enum.ts");
    expect(file?.content).toContain('import { Enum } from "@stackra/contracts";');
    expect(file?.content).toContain("/** The payment state of an order. */");
    expect(file?.content).toContain(
      'export const OrderPaymentState = Enum.of({\n  /** The not paid payment state. */\n  NotPaid: "not_paid",',
    );
    expect(file?.content).toContain(
      "export type OrderPaymentState = Enum.Value<typeof OrderPaymentState>;",
    );
  });

  it("has no file for a field that is not an enum", () => {
    const [field] = parseFields("details:json");
    expect(field === undefined ? "none" : enumFile(field, "order")).toBeUndefined();
  });
});
