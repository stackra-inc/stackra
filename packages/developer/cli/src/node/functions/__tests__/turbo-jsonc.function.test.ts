/**
 * Stackra file contract:
 * Purpose: unit tests of `turboJsonc` and `codePointOrder`: the header comments, one member per line with no
 *          trailing comma (a product app's starter), the tags on one line while they fit and one per line when they
 *          do not, the Stackra repository's trailing commas in both shapes, and the code-point comparator the
 *          templates sort dependency maps with.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decision 11: the turbo tags); STA-2869.
 */
import { describe, expect, it } from "@stackra/testing";

import { codePointOrder } from "#node/functions/code-point-order.function";
import { turboJsonc } from "#node/functions/turbo-jsonc.function";

describe("turboJsonc", () => {
  it("writes the header, then one member per line and no trailing comma", () => {
    expect(turboJsonc(["// Secrets: forbidden"], ["tier:service", "runtime:node"])).toBe(
      [
        "// Secrets: forbidden",
        "{",
        '  "$schema": "https://turborepo.dev/schema.json",',
        '  "extends": ["//"],',
        '  "tags": ["tier:service", "runtime:node"]',
        "}",
        "",
      ].join("\n"),
    );
  });

  it("puts each tag on its own line when the tags do not fit the width", () => {
    expect(turboJsonc([], ["tier:lib", "runtime:node"], { width: 30 })).toBe(
      [
        "{",
        '  "$schema": "https://turborepo.dev/schema.json",',
        '  "extends": ["//"],',
        '  "tags": [',
        '    "tier:lib",',
        '    "runtime:node"',
        "  ]",
        "}",
        "",
      ].join("\n"),
    );
  });
  it("writes the Stackra repository's trailing commas when asked, on one line and broken", () => {
    expect(turboJsonc([], ["tier:service", "runtime:node"], { trailingComma: true })).toContain(
      '  "tags": ["tier:service", "runtime:node"],\n}\n',
    );
    expect(
      turboJsonc([], ["tier:lib", "runtime:node"], { trailingComma: true, width: 30 }),
    ).toContain('  "tags": [\n    "tier:lib",\n    "runtime:node",\n  ],\n}\n');
  });
});

describe("codePointOrder", () => {
  it("sorts in code-point order, capitals and punctuation first", () => {
    expect(["b", "B", "@a", "a"].toSorted(codePointOrder)).toEqual(["@a", "B", "a", "b"]);
    expect(codePointOrder("a", "a")).toBe(0);
  });
});
