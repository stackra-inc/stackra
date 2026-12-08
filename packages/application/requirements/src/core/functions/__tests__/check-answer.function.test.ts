/**
 * Stackra file contract:
 * Purpose: unit tests of `checkAnswer`: confirmations, texts and URLs are normalised or refused with their codes.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkAnswer } from "#core/functions/check-answer.function";

describe("checkAnswer", () => {
  it("records a confirmation as yes and refuses anything else", () => {
    expect(checkAnswer("confirm", " YES ")).toEqual({ ok: true, answer: "yes" });
    expect(checkAnswer("confirm", "true")).toEqual({ ok: true, answer: "yes" });
    expect(checkAnswer("confirm", "no")).toEqual({ ok: false, code: "confirm_required" });
  });

  it("trims a text and refuses an empty or too long one", () => {
    expect(checkAnswer("text", "  123456789 ")).toEqual({ ok: true, answer: "123456789" });
    expect(checkAnswer("text", "   ")).toEqual({ ok: false, code: "answer_empty" });
    expect(checkAnswer("text", "x".repeat(501))).toEqual({ ok: false, code: "answer_too_long" });
  });

  it("takes only an absolute https URL", () => {
    expect(checkAnswer("url", "https://acme.example/privacy")).toEqual({
      ok: true,
      answer: "https://acme.example/privacy",
    });
    expect(checkAnswer("url", "http://acme.example")).toEqual({ ok: false, code: "url_invalid" });
    expect(checkAnswer("url", "acme.example")).toEqual({ ok: false, code: "url_invalid" });
  });
});
