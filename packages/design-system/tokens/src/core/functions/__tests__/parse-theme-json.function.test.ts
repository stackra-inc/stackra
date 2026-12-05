/**
 * Stackra file contract:
 * Purpose: proves the theme exports and the import round-trip: a full export and a changes-only export each read
 *          back to the theme they came from, a bare theme reads too, and text that is too long, not JSON, of an
 *          unknown format or not a usable theme is refused with InvalidThemeError, and a brand's §33 font keys
 *          (display, displayArabic, sansArabic) land on the theme's stacks, and that `layout.look` survives a full, a
 *          bare and a changes-only file and an unknown look is refused with its path (STA-3194). Also proves the DTCG
 *          export's shape: colours by mode, font lists, dimensions without `var()` and the material levels.
 * Boundary: in-memory themes only.
 * Runtime: node
 * Governing contract: ADR 0320 (the Theme Studio); ADR 0022 (test placement).
 */
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { THEME_JSON_FORMATS } from "#core/constants/theme-json-formats.constant";
import { InvalidThemeError } from "#core/errors/invalid-theme.error";
import { deriveTheme } from "#core/functions/derive-theme.function";
import { exportThemeDiff } from "#core/functions/export-theme-diff.function";
import { exportThemeJson } from "#core/functions/export-theme-json.function";
import { parseThemeJson } from "#core/functions/parse-theme-json.function";
import { themeToDtcg } from "#core/functions/theme-to-dtcg.function";

const ACME = deriveTheme(STACKRA_THEME, { name: "acme", accent: { hue: 30, chroma: 0.14 } });

/** A theme that asks for the line look (ADR 0537 decision 5). */
const LINE = deriveTheme(STACKRA_THEME, { name: "line-acme" });
const LINE_THEME = { ...LINE, layout: { ...LINE.layout, look: "line" as const } };

const problemsOf = (text: string) => {
  try {
    parseThemeJson(text, STACKRA_THEME);
  } catch (error) {
    expect(error).toBeInstanceOf(InvalidThemeError);
    return (error as InvalidThemeError).problems;
  }
  return [];
};

describe("theme JSON", () => {
  it("reads a full export back to its theme", () => {
    const file = exportThemeJson(ACME);
    expect(file.format).toBe(THEME_JSON_FORMATS.theme);
    expect(file.variables.heroui.light["--accent"]).toBe(ACME.colors.accent.light);
    expect(parseThemeJson(JSON.stringify(file), STACKRA_THEME)).toEqual(ACME);
  });

  it("reads a changes-only export back onto its base", () => {
    const file = exportThemeDiff(STACKRA_THEME, ACME);
    expect(file).toMatchObject({ format: THEME_JSON_FORMATS.diff, base: "stackra", name: "acme" });
    expect(Object.keys(file.changes)).toEqual(["name", "colors", "palette"]);
    expect(parseThemeJson(JSON.stringify(file), STACKRA_THEME)).toEqual(ACME);
  });

  // @covers sta-1386
  it("reads a brand's §33 font keys, sansArabic as the arabic stack, and keeps the base for a key left out", () => {
    const file = {
      format: THEME_JSON_FORMATS.diff,
      tokenSet: 1,
      base: "stackra",
      name: "velora",
      changes: {
        name: "velora",
        fontFamily: {
          display: '"Cormorant Garamond", serif',
          displayArabic: '"Markazi Text", serif',
          sansArabic: '"Markazi Text", "IBM Plex Sans Arabic", sans-serif',
        },
      },
    };
    expect(parseThemeJson(JSON.stringify(file), STACKRA_THEME).fontFamily).toEqual({
      sans: STACKRA_THEME.fontFamily.sans,
      mono: STACKRA_THEME.fontFamily.mono,
      arabic: '"Markazi Text", "IBM Plex Sans Arabic", sans-serif',
      display: '"Cormorant Garamond", serif',
      displayArabic: '"Markazi Text", serif',
    });
    const bare = { ...file, changes: { name: "velora" } };
    expect(parseThemeJson(JSON.stringify(bare), STACKRA_THEME).fontFamily).toEqual(
      STACKRA_THEME.fontFamily,
    );
  });

  it("reads a bare theme", () => {
    expect(parseThemeJson(JSON.stringify(ACME), STACKRA_THEME)).toEqual(ACME);
  });

  it("refuses text that is too long, not JSON, of an unknown format or not a theme", () => {
    expect(problemsOf(" ".repeat(600_000))).toEqual(["the file is over 512000 characters"]);
    expect(problemsOf("{not json")).toEqual(["the file is not JSON"]);
    expect(problemsOf("[1]")).toEqual(["the file is not a JSON object"]);
    expect(problemsOf('{"format":"figma/9"}')).toEqual(['"figma/9" is not a theme format']);
    expect(problemsOf('{"format":"stackra.theme-diff/1","changes":3}')).toEqual([
      "changes is not an object",
    ]);
    expect(problemsOf('{"name":"x"}').length).toBeGreaterThan(0);
  });
});

// Traces to STA-3194 (ADR 0537, the look switch).
describe("theme JSON layout.look", () => {
  it("reads a full export of a line theme back with its look", () => {
    const file = exportThemeJson(LINE_THEME);
    const read = parseThemeJson(JSON.stringify(file), STACKRA_THEME);
    expect(read.layout.look).toBe("line");
    expect(read).toEqual(LINE_THEME);
  });

  it("reads a bare line theme back with its look", () => {
    expect(parseThemeJson(JSON.stringify(LINE_THEME), STACKRA_THEME).layout.look).toBe("line");
  });

  it("carries the look in a changes-only export and applies it to the base", () => {
    const file = exportThemeDiff(STACKRA_THEME, LINE_THEME);
    expect(file.changes).toEqual({ name: "line-acme", layout: { look: "line" } });
    expect(parseThemeJson(JSON.stringify(file), STACKRA_THEME)).toEqual(LINE_THEME);
  });

  it("leaves a theme that never named a look without one", () => {
    expect("look" in parseThemeJson(JSON.stringify(ACME), STACKRA_THEME).layout).toBe(false);
  });

  it("refuses an unknown look with the field's path, in a full, a bare and a changes-only file", () => {
    const refused = ["layout.look is not filled or line"];
    const bad = { ...LINE_THEME, layout: { ...LINE_THEME.layout, look: "strata" } };
    expect(problemsOf(JSON.stringify(exportThemeJson(bad as never)))).toEqual(refused);
    expect(problemsOf(JSON.stringify(bad))).toEqual(refused);
    const diff = {
      format: THEME_JSON_FORMATS.diff,
      tokenSet: 1,
      base: "stackra",
      name: "line-acme",
      changes: { layout: { look: "strata" } },
    };
    expect(problemsOf(JSON.stringify(diff))).toEqual(refused);
  });
});

describe("themeToDtcg", () => {
  const tokens = themeToDtcg(ACME) as Record<string, Record<string, unknown>>;

  it("writes the colours by mode and the font stacks as lists", () => {
    const light = (tokens["color"]?.["light"] ?? {}) as Record<string, unknown>;
    expect(light["accent"]).toEqual({
      $type: "color",
      $value: {
        colorSpace: "oklch",
        components: [0.546, 0.14, 30],
        hex: ACME.colors.accent.hexLight.slice(0, 7),
      },
    });
    expect(tokens["font"]?.["sans"]).toEqual({
      $type: "fontFamily",
      $value: ["Geist", "ui-sans-serif", "system-ui", "sans-serif"],
    });
  });

  it("leaves out a length that refers to another property and keeps the material levels", () => {
    expect(tokens["radius"]?.["field"]).toBeUndefined();
    expect(tokens["radius"]?.["base"]).toEqual({
      $type: "dimension",
      $value: { value: 0.25, unit: "rem" },
    });
    expect(tokens["material"]?.["thin"]).toMatchObject({
      blur: { $type: "dimension", $value: { value: 12, unit: "px" } },
    });
  });
});
