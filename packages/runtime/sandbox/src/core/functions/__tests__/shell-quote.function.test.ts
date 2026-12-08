/**
 * Stackra file contract:
 * Purpose: unit tests of `shellQuote`: every word single-quoted, a single quote inside a word escaped, and the line a
 *          real POSIX shell splits back into exactly the same words.
 * Boundary: test only; runs `sh` for the round trip.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 2).
 */
import { execFileSync } from "node:child_process";

import { describe, expect, it } from "@stackra/testing";

import { shellQuote } from "#core/functions/shell-quote.function";

describe(shellQuote, () => {
  it("quotes every word", () => {
    expect(shellQuote(["echo", "it's", "$HOME"])).toBe("'echo' 'it'\\''s' '$HOME'");
    expect(shellQuote([])).toBe("");
  });

  it("survives a real shell unchanged", () => {
    const words = ["a b", "it's", "$(whoami)", "`id`", "*", "\\n", "", "ünï"];
    const line = `printf '%s\\n' ${shellQuote(words)}`;
    expect(execFileSync("sh", ["-c", line], { encoding: "utf8" }).split("\n").slice(0, -1)).toEqual(
      words,
    );
  });
});
