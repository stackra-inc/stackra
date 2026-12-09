/**
 * Stackra file contract:
 * Purpose: unit tests of `summaryOf`, the card summary (STA-3826): `stackra.summary` wins over the description; else
 *          the description's first sentence, not cut inside an abbreviation, an initial or a version number; long
 *          text is cut at a word with an ellipsis; whitespace and empty values are handled.
 * Boundary: test only; a pure function, no fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3826.
 */
import { summaryOf } from "#src/browse/summary-of";

/** An item's summary inputs, with the `stackra` field's kind filled. */
const of = (description: string | null, stackra: Record<string, unknown> = {}) =>
  summaryOf({ description, stackra: { kind: "package", ...stackra } });

describe("summaryOf", () => {
  it("uses `stackra.summary` when the package declares one", () => {
    expect(of("Jobs and retries. Long text.", { summary: "Background jobs." })).toBe(
      "Background jobs.",
    );
    // Its whitespace is collapsed, and it is used whole (not cut to a sentence) up to the limit.
    expect(of(null, { summary: "  Queues.\n  Retries too. " })).toBe("Queues. Retries too.");
  });

  it("falls back to the description when the summary is empty or not text", () => {
    expect(of("Jobs. Retries.", { summary: "   " })).toBe("Jobs.");
    expect(of("Jobs. Retries.", { summary: 42 })).toBe("Jobs.");
  });

  it("keeps the first sentence of the description", () => {
    expect(of("Deploy-time values. Read once at boot. Never at runtime.")).toBe(
      "Deploy-time values.",
    );
    expect(of("Is it typed? Yes, always.")).toBe("Is it typed?");
    expect(of("Ships fast! Tested.")).toBe("Ships fast!");
    expect(of("هل هو مكتوب؟ نعم دائمًا.")).toBe("هل هو مكتوب؟");
  });

  it("does not end a sentence inside an abbreviation, an initial or a version", () => {
    expect(of("Adapters, e.g. Stripe and Paymob, for payments. More.")).toBe(
      "Adapters, e.g. Stripe and Paymob, for payments.",
    );
    expect(of("Built on v1.2 of the spec by J. Smith. More.")).toBe(
      "Built on v1.2 of the spec by J. Smith.",
    );
    expect(of("Money, i.e. amounts and currencies. More.")).toBe(
      "Money, i.e. amounts and currencies.",
    );
  });

  it("keeps a description with no sentence end whole, its whitespace collapsed", () => {
    expect(of("Core kernel\n\n  for every module")).toBe("Core kernel for every module");
  });

  it("cuts a long text at a word, with an ellipsis, never past 181 characters", () => {
    const long = `${"word ".repeat(80)}end.`;
    const summary = of(long) ?? "";
    expect(summary.length).toBeLessThanOrEqual(181);
    expect(summary.endsWith("word…")).toBe(true);
    const declared = of(null, { summary: "x".repeat(300) }) ?? "";
    expect(declared).toBe(`${"x".repeat(180)}…`);
  });

  it("answers null when there is nothing to show", () => {
    expect(of(null)).toBeNull();
    expect(of("   ")).toBeNull();
  });
});
