/**
 * Stackra file contract:
 * Purpose: unit tests of `pickKindEntries` (STA-3669): every entry of the set when `--entries` is absent; the named
 *          ones in the set's order from a comma list or an array; a refusal naming the set for an unknown name, and
 *          one for a value that names none (`none` or empty), since a UI package with no entry has nothing to load.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0126 (scaffold templates); ADR 0436 (decision 2).
 */
import { describe, expect, it } from "@stackra/testing";

import { UI_PACKAGE_ENTRIES } from "#node/scaffold/constants/ui-package-entries.constant";
import { pickKindEntries } from "#node/scaffold/functions/pick-kind-entries.function";

describe("pickKindEntries", () => {
  it("picks every entry when --entries is absent", () => {
    expect(pickKindEntries(UI_PACKAGE_ENTRIES, undefined)).toEqual([
      "console",
      "landing",
      "native",
    ]);
  });

  it("keeps the set's order whatever order the value names them in", () => {
    expect(pickKindEntries(UI_PACKAGE_ENTRIES, "native, console")).toEqual(["console", "native"]);
    expect(pickKindEntries(UI_PACKAGE_ENTRIES, ["landing"])).toEqual(["landing"]);
  });

  it("refuses a name outside the set, naming the set", () => {
    expect(() => pickKindEntries(UI_PACKAGE_ENTRIES, "console,react")).toThrow(
      'unknown entry "react" — one of: console, landing, native',
    );
  });

  it("refuses a value that names no entry", () => {
    for (const value of ["none", "", " , "])
      expect(() => pickKindEntries(UI_PACKAGE_ENTRIES, value)).toThrow(/at least one entry/);
  });

  it("names a source file, a runtime and a folder for every entry", () => {
    for (const [name, entry] of Object.entries(UI_PACKAGE_ENTRIES)) {
      expect(entry.source).toBe(`src/${name}.tsx`);
      expect(["browser", "react-native"]).toContain(entry.runtime);
      expect(entry.folder).toBe(entry.runtime === "react-native" ? "native" : "react");
    }
  });
});
