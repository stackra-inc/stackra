/**
 * Stackra file contract:
 * Purpose: tests of the whole-file text check and the CSV guard (follow-ups of STA-3331): `isTextFile` passes UTF-8 text
 *          and refuses a file whose text head hides a binary tail or broken UTF-8; `csvSafeCell` neutralises a cell a
 *          spreadsheet would run as a formula (`=`, `+`, `-`, `@`, tab, carriage return) and leaves the rest;
 *          `csvSafeRows` writes rows as quoted, neutralised CSV for exports and previews.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (the plan's step 3.6); STA-3331.
 */
import { describe, expect, it } from "@stackra/testing";

import { csvSafeCell } from "#contracts/functions/csv-safe-cell.function";
import { csvSafeRows } from "#contracts/functions/csv-safe-rows.function";
import { isTextFile } from "#contracts/functions/is-text-file.function";

describe("isTextFile", () => {
  it("passes UTF-8 text and refuses a binary tail or broken UTF-8 past the head", () => {
    const text = new TextEncoder().encode(`${"طلب ".repeat(400)}\n`);
    expect(isTextFile(text)).toBe(true);
    const tail = new Uint8Array(text.length + 4);
    tail.set(text);
    tail.set([0x00, 0x01, 0x02, 0x03], text.length);
    expect(isTextFile(tail)).toBe(false);
    const broken = new Uint8Array([...new TextEncoder().encode("a".repeat(900)), 0xc3, 0x28]);
    expect(isTextFile(broken)).toBe(false);
  });
});

describe("csvSafeCell and csvSafeRows", () => {
  it.each(["=SUM(A1)", "+1", "-1+2", "@cmd", "\tx", "\rx"])("neutralises %j", (cell) => {
    expect(csvSafeCell(cell)).toBe(`'${cell}`);
  });

  it("leaves ordinary cells, and writes quoted rows", () => {
    expect(csvSafeCell("1042")).toBe("1042");
    expect(
      csvSafeRows([
        ["Order", "Note"],
        ["1042", '=HYPERLINK("x")'],
        ["a,b", 'say "hi"'],
      ]),
    ).toBe('Order,Note\r\n1042,"\'=HYPERLINK(""x"")"\r\n"a,b","say ""hi"""');
  });
});
