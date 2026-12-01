/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreHostPaths`: the block opens at the top of an existing `paths` (keeping the host's
 *          entries and comments), adds `paths` to a `compilerOptions` without one, replaces itself on a second run
 *          (so a run is idempotent and a removed key leaves), never leaves a trailing comma before `}`, and gives
 *          undefined for a file with no `compilerOptions`.
 * Boundary: test only; pure strings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-11-30); STA-2932.
 */
import { describe, expect, it } from "@stackra/testing";

import { ENCORE_HOST_PATHS_MARKERS } from "#core/constants/encore-host-paths-markers.constant";

const { begin: ENCORE_HOST_PATHS_BEGIN, end: ENCORE_HOST_PATHS_END } = ENCORE_HOST_PATHS_MARKERS;
import { emitEncoreHostPaths } from "#core/functions/emit-encore-host-paths.function";

/** The file as Encore reads it: JSON with whole-line comments, and no trailing comma (JSON.parse refuses one). */
const parse = (text: string): { compilerOptions: Record<string, unknown> } =>
  JSON.parse(text.replaceAll(/^\s*\/\/.*$/gm, "")) as { compilerOptions: Record<string, unknown> };

const PATHS = {
  "#node/*": ["./sales/src/node/*.ts", "./stock/src/node/*.ts"],
  "#stackra/*": ["./sales/.stackra/gen/*.ts"],
};

const WITH_PATHS = [
  "{",
  '  "compilerOptions": {',
  '    "strict": true,',
  '    "paths": {',
  "      // the host's own alias",
  '      "~encore/*": ["./encore.gen/*"]',
  "    }",
  "  }",
  "}",
  "",
].join("\n");

describe("emitEncoreHostPaths", () => {
  it("opens the block at the top of an existing paths, keeping the host's entries and comments", () => {
    const out = emitEncoreHostPaths(WITH_PATHS, PATHS) ?? "";
    expect(parse(out).compilerOptions["paths"]).toEqual({
      ...PATHS,
      "~encore/*": ["./encore.gen/*"],
    });
    expect(out).toContain("      // the host's own alias\n");
    expect(out).toContain(
      `      ${ENCORE_HOST_PATHS_BEGIN}\n      "#node/*": [\n        "./sales/src/node/*.ts",`,
    );
    expect(out.indexOf(ENCORE_HOST_PATHS_END)).toBeLessThan(out.indexOf('"~encore/*"'));
  });

  it("replaces its own block on a later run, so a run is idempotent and a removed key leaves", () => {
    const first = emitEncoreHostPaths(WITH_PATHS, PATHS) ?? "";
    expect(emitEncoreHostPaths(first, PATHS)).toBe(first);
    const fewer = emitEncoreHostPaths(first, { "#node/*": ["./sales/src/node/*.ts"] }) ?? "";
    expect(parse(fewer).compilerOptions["paths"]).toEqual({
      "#node/*": ["./sales/src/node/*.ts"],
      "~encore/*": ["./encore.gen/*"],
    });
    // No member left: the markers stay, the host's entries follow, and the file still parses.
    const none = emitEncoreHostPaths(fewer, {}) ?? "";
    expect(parse(none).compilerOptions["paths"]).toEqual({ "~encore/*": ["./encore.gen/*"] });
    expect(none).toContain(ENCORE_HOST_PATHS_BEGIN);
  });

  it("writes no trailing comma when the block is the only entry", () => {
    const only = ['{\n  "compilerOptions": {\n    "paths": {}\n  }\n}\n'].join("");
    const out = emitEncoreHostPaths(only, PATHS) ?? "";
    expect(parse(out).compilerOptions["paths"]).toEqual(PATHS);
    expect(emitEncoreHostPaths(out, PATHS)).toBe(out);
  });

  it("adds paths to a compilerOptions without one, empty or not", () => {
    for (const source of [
      '{\n  "compilerOptions": {\n    "strict": true\n  }\n}\n',
      '{\n  "compilerOptions": {}\n}\n',
    ]) {
      const out = emitEncoreHostPaths(source, PATHS) ?? "";
      expect(parse(out).compilerOptions["paths"]).toEqual(PATHS);
      expect(emitEncoreHostPaths(out, PATHS)).toBe(out);
    }
    expect(
      parse(
        emitEncoreHostPaths('{\n  "compilerOptions": {\n    "strict": true\n  }\n}\n', PATHS) ?? "",
      ).compilerOptions["strict"],
    ).toBe(true);
  });

  it("gives undefined for a file with no compilerOptions", () => {
    expect(emitEncoreHostPaths('{ "extends": "./base.json" }\n', PATHS)).toBeUndefined();
  });
});
