/**
 * Stackra file contract:
 * Purpose: the envelope redaction guard (STA-3953): a refusal's details reach the client only in allowed shapes and
 *          redacted, through `envelopeDetails`, `Refusal.toEnvelope` and `problemOf` alike: secret-named, personal and
 *          `@Classified` fields are masked, secret shapes inside strings are masked, errors, class instances, functions
 *          and over-deep values are dropped, dates and bigints become strings, a value object's `toJSON` is used; and
 *          `refusal.details` keeps the raw fields for server code.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0232 (amendment of 2026-12-09: details are redacted before they leave);
 *                     ADR 0147 (decision 1); ADR 0134.
 */
import { DataClassification } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { Classified } from "@stackra/validation";

import { Refusal } from "#core/bases/refusal.base";
import { ErrorKind } from "#core/enums/error-kind.enum";
import { envelopeDetails } from "#core/functions/envelope-details.function";
import { problemOf } from "#core/functions/problem-of.function";

/** A value object that says what it is on the wire. */
class Money {
  amount = 0;

  currency = "";

  /** Money of `amount` minor units in `currency`. */
  static of(amount: number, currency: string): Money {
    return Object.assign(new Money(), { amount, currency });
  }

  toJSON(): { amount: number; currency: string } {
    return { amount: this.amount, currency: this.currency };
  }
}

/** A record that must never leave by being set on a refusal. */
class Customer {
  readonly id = "cus_1";

  readonly email = "a@example.test";
}

/** A made-up JWT, joined at run time so the secret scanner never meets a literal token. */
const JWT = ["eyJhbGciOiJIUzI1NiJ9", "eyJzdWIiOiJ1c3JfMSJ9", "c2lnbmF0dXJl"].join(".");

class PaymentRefusedError extends Refusal({ kind: ErrorKind.FailedPrecondition }) {
  @Classified(DataClassification.Pseudonymous)
  memberRef!: string;

  orderId!: string;

  email!: string;

  accessToken!: string;

  note!: string;

  total!: Money;

  owed!: bigint;

  at!: Date;

  customer!: Customer;

  cause2!: Error;

  limits!: { readonly daily: number; readonly password: string };
}

/** A refusal with every kind of detail the allow-list and `redact` decide on. */
function refusal(): PaymentRefusedError {
  return PaymentRefusedError.create({
    orderId: "ord_1",
    email: "buyer@example.test",
    accessToken: "tok_live_secret",
    note: `retry with Bearer ${JWT}`,
    memberRef: "mem_77",
    total: Money.of(1250, "EGP"),
    owed: 12n,
    at: new Date("2026-12-09T10:00:00.000Z"),
    customer: new Customer(),
    cause2: new Error("stack and all"),
    limits: { daily: 3, password: "hunter2" },
  });
}

const EXPECTED = {
  orderId: "ord_1",
  email: "[redacted]",
  accessToken: "[redacted]",
  note: "retry with [redacted]",
  memberRef: "[redacted]",
  total: { amount: 1250, currency: "EGP" },
  owed: "12",
  at: "2026-12-09T10:00:00.000Z",
  limits: { daily: 3, password: "[redacted]" },
};

describe(envelopeDetails, () => {
  it("keeps allowed shapes and masks secret, personal and classified fields", () => {
    expect(envelopeDetails(refusal().details, ["memberRef"])).toEqual(EXPECTED);
  });

  it("is what the envelope and the problem details carry, while details stay raw", () => {
    const refused = refusal();
    expect(refused.toEnvelope().details).toEqual(EXPECTED);
    const problem = problemOf(refused, { correlationId: "req_1" });
    expect(problem["details"]).toEqual(EXPECTED);
    const wire = JSON.stringify(problem);
    const leaks = [
      "buyer@example.test",
      "tok_live_secret",
      JWT,
      "mem_77",
      "hunter2",
      "a@example.test",
    ];
    for (const leaked of leaks) expect(wire).not.toContain(leaked);
    expect(wire).not.toContain("stack and all");
    expect(refused.details["email"]).toBe("buyer@example.test");
  });

  it("drops functions, non-finite numbers and values deeper than the limit", () => {
    expect(
      envelopeDetails({
        fn: () => 1,
        nan: Number.NaN,
        list: [1, Number.POSITIVE_INFINITY, "two"],
        deep: { a: { b: { c: { d: "gone" } } } },
        map: new Map([["k", "v"]]),
      }),
    ).toEqual({ list: [1, "two"], deep: { a: { b: {} } } });
  });
});
