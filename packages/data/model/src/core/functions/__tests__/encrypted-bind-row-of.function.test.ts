/**
 * Stackra file contract:
 * Purpose: unit tests of `encryptedBindRowOf`: `true` or `"migrating"` for a row-bound model, inherited by a subclass;
 *          false for a model not bound to its row and for one without the trait.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0476 (as amended 2026-12-09); STA-3977 (F5).
 */
import { describe, expect, it } from "@stackra/testing";

import { Model } from "#core/bases/model.base";
import { encryptedBindRowOf } from "#core/functions/encrypted-bind-row-of.function";
import { HasEncryptedFields } from "#core/traits/has-encrypted-fields.trait";

class Card extends Model.with(HasEncryptedFields({ bindRow: true }, "pan")) {
  pan!: string;
}

class VirtualCard extends Card {}

class MovingCard extends Model.with(HasEncryptedFields({ bindRow: "migrating" }, "pan")) {
  pan!: string;
}

class Contact extends Model.with(HasEncryptedFields("email")) {
  email!: string;
}

class Note extends Model {
  body!: string;
}

describe(encryptedBindRowOf, () => {
  it("reads the row binding, also through a subclass", () => {
    expect(encryptedBindRowOf(Card)).toBe(true);
    expect(encryptedBindRowOf(VirtualCard)).toBe(true);
    expect(encryptedBindRowOf(MovingCard)).toBe("migrating");
  });

  it("is false for a model not bound to its row and a model without the trait", () => {
    expect(encryptedBindRowOf(Contact)).toBe(false);
    expect(encryptedBindRowOf(Note)).toBe(false);
  });
});
