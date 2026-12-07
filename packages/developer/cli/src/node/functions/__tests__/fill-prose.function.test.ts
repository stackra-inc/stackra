/**
 * Stackra file contract:
 * Purpose: unit tests of `fillProse`: greedy filling to the width (a line of exactly the width allowed), runs of
 *          spaces and line breaks read as one space, an inline code span kept whole even with spaces inside it and
 *          joined to the punctuation written against it, a double-backtick span, an unclosed backtick read as text,
 *          a word wider than the width standing on its own line, a list, heading or quote marker never starting a
 *          line (it moves down with the word before it), splitting at spaces, tabs and line breaks only, an escaped
 *          backtick and widths counted as the formatter counts them (emoji two columns, combining marks none).
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-2869.
 */
import { describe, expect, it } from "@stackra/testing";

import { fillProse } from "#node/functions/fill-prose.function";

describe("fillProse", () => {
  it("fills each line with as many words as fit, a line of exactly the width included", () => {
    expect(fillProse("one two three four", 7)).toBe("one two\nthree\nfour");
    expect(fillProse("abc def", 7)).toBe("abc def");
    expect(fillProse("abc defg", 7)).toBe("abc\ndefg");
  });

  it("reads any run of spaces or line breaks as one space", () => {
    expect(fillProse("  one\n two   three \n", 100)).toBe("one two three");
  });

  it("keeps an inline code span whole, with the punctuation written against it", () => {
    expect(fillProse("see (`a b c`), then", 9)).toBe("see\n(`a b c`),\nthen");
    expect(fillProse("x ``a ` b`` y", 4)).toBe("x\n``a ` b``\ny");
  });

  it("reads an unclosed backtick as plain text", () => {
    expect(fillProse("a `b c", 3)).toBe("a\n`b\nc");
  });

  it("puts a word wider than the width on a line of its own", () => {
    expect(fillProse("a verylongword b", 5)).toBe("a\nverylongword\nb");
  });

  it("never starts a line with a word that would make it a list item, a heading or a quote", () => {
    expect(fillProse("rules for a - and more", 12)).toBe("rules for\na - and more");
    for (const marker of ["+", "*", "#", "######", "5.", "2)", ">=24", ">"])
      expect(
        fillProse(`aaaa bb ${marker} cc`, 7)
          .split("\n")
          .some((line) => line.startsWith(marker)),
      ).toBe(false);
    // Seven hashes are no heading, and `5.x` is no list marker: both may start a line.
    expect(fillProse("aaaa bb ####### cc", 7)).toBe("aaaa bb\n#######\ncc");
    expect(fillProse("aaaa bb 5.x cc", 7)).toBe("aaaa bb\n5.x cc");
  });

  it("splits at spaces, tabs and line breaks only, never at a no-break space", () => {
    expect(fillProse("a\u00a0b c", 3)).toBe("a\u00a0b\nc");
    expect(fillProse("a\tb", 100)).toBe("a b");
  });

  it("reads an escaped backtick as text, not as the start of a code span", () => {
    expect(fillProse("x \\` y z`", 3)).toBe("x\n\\`\ny\nz`");
  });

  it("counts an emoji as two columns and a combining mark as none", () => {
    expect(fillProse("\u{1f680}\u{1f680} ab", 5)).toBe("\u{1f680}\u{1f680}\nab");
    expect(fillProse("e\u0301e\u0301 ab", 5)).toBe("e\u0301e\u0301 ab");
  });

  it("fills to the starter's 100 columns by default", () => {
    const text = Array.from({ length: 30 }, () => "word").join(" ");
    for (const line of fillProse(text).split("\n")) expect(line.length).toBeLessThanOrEqual(100);
    expect(fillProse(text).split("\n")[0]).toHaveLength(99);
  });
});
