/**
 * Stackra file contract:
 * Purpose: unit tests of `addMobileEntry`: a new `app:mobile` member gets `mobile.<name>` with `member: apps/<name>`,
 *          its English name and the production channel, beside an existing `mobile` map or a new one, with every other
 *          key and comment kept, also under an empty `mobile:` placeholder; an existing entry, a text that is not a
 *          YAML map and a `mobile` that holds something other than a map are left unchanged.
 * Boundary: test only; strings in, strings out.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 2); STA-3665.
 */
import { parse } from "yaml";

import { describe, expect, it } from "@stackra/testing";

import { addMobileEntry } from "#node/scaffold/functions/add-mobile-entry.function";

const ENTRY = {
  member: "apps/field",
  identity: { name: { en: "Field" } },
  eas: { channel: "production" },
};

describe("addMobileEntry", () => {
  it("adds the entry under a new mobile map and keeps the comments", () => {
    const text = "# The root runway.\nversion: 3\nproduct:\n  key: acme # the product key\n";
    const result = addMobileEntry(text, "field", "Field");
    expect(result.added).toBe(true);
    expect(result.text).toContain("# The root runway.");
    expect(result.text).toContain("# the product key");
    expect(parse(result.text)).toEqual({
      version: 3,
      product: { key: "acme" },
      mobile: { field: ENTRY },
    });
  });

  it("adds beside the apps already in mobile", () => {
    const text = "version: 3\nmobile:\n  staff:\n    template: stackra/mobile@0\n";
    const result = addMobileEntry(text, "field", "Field");
    expect(parse(result.text)).toEqual({
      version: 3,
      mobile: { staff: { template: "stackra/mobile@0" }, field: ENTRY },
    });
  });

  it("fills an empty mobile placeholder instead of throwing", () => {
    for (const text of ["version: 3\nmobile:\n", "version: 3\nmobile: # apps come later\n"]) {
      const result = addMobileEntry(text, "field", "Field");
      expect(result.added).toBe(true);
      expect(parse(result.text)).toEqual({ version: 3, mobile: { field: ENTRY } });
    }
  });

  it("leaves an existing entry and a text that is not a map unchanged", () => {
    const text = "version: 3\nmobile:\n  field:\n    template: stackra/mobile@0\n";
    expect(addMobileEntry(text, "field", "Field")).toEqual({ text, added: false });
    expect(addMobileEntry("- a\n- b\n", "field", "Field")).toEqual({
      text: "- a\n- b\n",
      added: false,
    });
    expect(addMobileEntry("version: 3\nmobile: 5\n", "field", "Field")).toEqual({
      text: "version: 3\nmobile: 5\n",
      added: false,
    });
    expect(addMobileEntry("version: [\n", "field", "Field")).toEqual({
      text: "version: [\n",
      added: false,
    });
  });
});
