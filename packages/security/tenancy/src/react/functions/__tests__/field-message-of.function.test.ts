/**
 * Stackra file contract:
 * Purpose: unit tests of `fieldMessageOf`: a server's message shows as it came; the host's words win for an empty or a
 *          malformed field; without them the schema's `tenancy::` key is translated through `t` (so an Arabic
 *          translator gives Arabic, review L7), and a message that is not a key shows as written.
 * Boundary: test only; pure, with a fake translator.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3298.
 */
import { describe, expect, it } from "@stackra/testing";

import { fieldMessageOf } from "#react/functions/field-message-of.function";

/** An Arabic translator of the two keys the cases use. */
const arabic = (key: string) =>
  ({
    "tenancy::forms.email_required": "أدخل عنوان البريد الإلكتروني",
    "tenancy::forms.too_long": "استخدم 200 حرف على الأكثر",
  })[key] ?? key;

describe(fieldMessageOf, () => {
  it("shows a server's message as it came, translating a tenancy key (re-review N2)", () => {
    expect(fieldMessageOf({ type: "server", message: "Taken" }, "x", {}, arabic)).toBe("Taken");
    expect(
      fieldMessageOf({ type: "server", message: "tenancy::forms.too_long" }, "x", {}, arabic),
    ).toBe("استخدم 200 حرف على الأكثر");
  });

  it("prefers the host's words for an empty and a malformed field", () => {
    const words = { required: "Required.", invalid: "Not valid." };
    const error = { type: "too_small", message: "tenancy::forms.email_required" };
    expect(fieldMessageOf(error, "  ", words, arabic)).toBe("Required.");
    expect(fieldMessageOf(error, "x", words, arabic)).toBe("Not valid.");
  });

  it("translates the schema's key when the host gives no words, and shows any other message as written", () => {
    expect(
      fieldMessageOf(
        { type: "too_small", message: "tenancy::forms.email_required" },
        "",
        {},
        arabic,
      ),
    ).toBe("أدخل عنوان البريد الإلكتروني");
    expect(
      fieldMessageOf({ type: "too_big", message: "tenancy::forms.too_long" }, "x", {}, arabic),
    ).toBe("استخدم 200 حرف على الأكثر");
    expect(fieldMessageOf({ type: "custom", message: "Plain" }, "x", {}, arabic)).toBe("Plain");
    expect(fieldMessageOf(undefined, "x", {}, arabic)).toBeUndefined();
  });
});
