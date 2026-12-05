/**
 * Stackra file contract:
 * Purpose: unit tests of `addDependency` and `updateDiff`: one line goes into a multi-line `dependencies` block in name
 *          order (first, middle, last, into an empty block) with the file's indentation; a single-line block or a file
 *          with no block is rewritten as JSON; a package already declared leaves the text as it was; and the diff of
 *          the change is one hunk with three lines of context.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 7 (review H1).
 */
import { describe, expect, it } from "@stackra/testing";

import { addDependency } from "#node/functions/add-dependency.function";
import { updateDiff } from "#node/functions/update-diff.function";

const file = (deps: string) => `{\n  "name": "x",\n  "dependencies": {${deps}}\n}\n`;

describe("addDependency", () => {
  it.each([
    [
      "first",
      file('\n    "b": "1",\n    "c": "1"\n  '),
      "a",
      file('\n    "a": "2",\n    "b": "1",\n    "c": "1"\n  '),
    ],
    [
      "middle",
      file('\n    "a": "1",\n    "c": "1"\n  '),
      "b",
      file('\n    "a": "1",\n    "b": "2",\n    "c": "1"\n  '),
    ],
    [
      "last",
      file('\n    "a": "1",\n    "b": "1"\n  '),
      "c",
      file('\n    "a": "1",\n    "b": "1",\n    "c": "2"\n  '),
    ],
    ["empty", file("\n  "), "a", file('\n    "a": "2"\n  ')],
  ])("inserts %s in name order", (_, text, name, expected) => {
    expect(addDependency(text, name, "2")).toBe(expected);
  });

  it("rewrites a single-line block or a missing one as JSON", () => {
    expect(JSON.parse(addDependency('{ "dependencies": { "b": "1" } }', "a", "2"))).toEqual({
      dependencies: { a: "2", b: "1" },
    });
    expect(addDependency('{ "name": "x" }', "a", "2")).toBe(
      '{\n  "name": "x",\n  "dependencies": {\n    "a": "2"\n  }\n}\n',
    );
  });

  it("leaves a package declared in dependencies alone, and adds one declared only as a dev dependency", () => {
    const text = '{ "dependencies": { "a": "1" } }';
    expect(addDependency(text, "a", "2")).toBe(text);
    expect(JSON.parse(addDependency('{ "devDependencies": { "a": "1" } }', "a", "2"))).toEqual({
      devDependencies: { a: "1" },
      dependencies: { a: "2" },
    });
  });

  it("keeps CRLF line endings", () => {
    const crlf = file('\n    "a": "1"\n  ').replaceAll("\n", "\r\n");
    const result = addDependency(crlf, "b", "2");
    expect(result).toBe(file('\n    "a": "1",\n    "b": "2"\n  ').replaceAll("\n", "\r\n"));
    expect(result.replaceAll("\r\n", "")).not.toContain("\n");
  });
});

describe("updateDiff", () => {
  it("writes one hunk with its context, and no hunk for equal texts", () => {
    expect(updateDiff("p", "1\n2\n3\n4\n5\n6\n7\n8\n", "1\n2\n3\n4\nx\n5\n6\n7\n8\n")).toBe(
      "--- a/p\n+++ b/p\n@@ -2,6 +2,7 @@\n 2\n 3\n 4\n+x\n 5\n 6\n 7\n",
    );
    expect(updateDiff("p", "a\n", "a\n")).toBe("--- a/p\n+++ b/p\n");
  });
});
