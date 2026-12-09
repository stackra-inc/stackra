/**
 * Stackra file contract:
 * Purpose: unit tests of the cards' cover helpers (STA-3826): `coverSvg` is deterministic (same name, same SVG; other
 *          names, other covers), is a well-formed SVG with only the allowed elements, uses every pattern family across
 *          names, and makes no external reference and carries no colour; `monogramOf` picks one or two letters;
 *          `coverPathOf` accepts a package's own relative image path and refuses URLs, traversal and unknown types.
 * Boundary: test only; pure functions, no fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3826.
 */
import { coverPathOf } from "#src/browse/cover-path-of";
import { coverSvg } from "#src/browse/cover-svg";
import { monogramOf } from "#src/browse/monogram-of";

/** The elements a generated cover may hold: the root, its background and the pattern paths. */
const ALLOWED = new Set(["svg", "rect", "path"]);

/**
 * Checks that markup is well-formed XML-ish SVG: every tag is allowed, every opened tag is closed in order, and the
 * text has nothing outside the root. Returns the element names in document order.
 */
const elementsOf = (svg: string): string[] => {
  const names: string[] = [];
  const open: string[] = [];
  const tag = /<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z-:]+="[^"<>]*")*)\s*(\/?)>/g;
  let at = 0;
  for (const match of svg.matchAll(tag)) {
    // Nothing but tags: a generated cover has no text node.
    expect(svg.slice(at, match.index).trim()).toBe("");
    at = match.index + match[0].length;
    const [, closing, name = "", , selfClosing] = match;
    expect(ALLOWED.has(name)).toBe(true);
    if (closing === "/") expect(open.pop()).toBe(name);
    else {
      names.push(name);
      if (selfClosing !== "/") open.push(name);
    }
  }
  expect(at).toBe(svg.length);
  expect(open).toEqual([]);
  return names;
};

describe("coverSvg", () => {
  it("draws the same cover for the same name, every time", () => {
    for (const name of ["@stackra/core", "@tanel/cli", "@stackra-pro/sync", "@stackra"])
      expect(coverSvg(name)).toBe(coverSvg(name));
  });

  it("draws different covers for different names", () => {
    const names = Array.from({ length: 40 }, (_, index) => `@stackra/package-${index}`);
    expect(new Set(names.map(coverSvg)).size).toBe(names.length);
  });

  it("uses every pattern family across names", () => {
    const patterns = new Set(
      Array.from(
        { length: 60 },
        (_, index) => /data-pattern="(\d)"/.exec(coverSvg(`@stackra/p${index}`))?.[1],
      ),
    );
    expect(patterns).toEqual(new Set(["0", "1", "2", "3"]));
  });

  it("is a well-formed SVG of a background and pattern paths only", () => {
    for (let index = 0; index < 40; index += 1) {
      const svg = coverSvg(`@scope/item-${index}`);
      const names = elementsOf(svg);
      expect(names[0]).toBe("svg");
      expect(names.filter((name) => name === "svg")).toHaveLength(1);
      expect(names).toContain("rect");
      expect(svg).toMatch(/^<svg class="cover-art" viewBox="0 0 320 120" /);
      expect(svg).toContain('aria-hidden="true"');
      // Every number in a path is finite: no NaN or Infinity from the generator.
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it("makes no external reference and carries no colour of its own", () => {
    for (let index = 0; index < 40; index += 1) {
      const svg = coverSvg(`@scope/item-${index}`);
      expect(svg).not.toMatch(/href|url\(|https?:|<image|<use|<script|<foreignObject|xmlns/i);
      // Colours come from the page CSS through classes, so the cover follows light, dark and the namespace accent.
      expect(svg).not.toMatch(/fill="(?!none)|stroke="|style=/);
    }
  });
});

describe("monogramOf", () => {
  it.each([
    ["@stackra/core", "C"],
    ["@stackra/loyalty-kit", "LK"],
    ["@stackra/agent-code-reviewer", "AC"],
    ["@stackra/ui.native", "UN"],
    ["@tanel", "T"],
    ["@stackra-pro", "SP"],
  ])("gives %s the monogram %s", (name, monogram) => {
    expect(monogramOf(name)).toBe(monogram);
  });
});

describe("coverPathOf", () => {
  it("takes `cover` first, then `icon`, with the type of its extension", () => {
    expect(coverPathOf({ kind: "package", cover: "./assets/cover.png", icon: "icon.svg" })).toEqual(
      {
        path: "assets/cover.png",
        role: "cover",
        type: "image/png",
      },
    );
    expect(coverPathOf({ kind: "package", icon: "brand/Icon.SVG" })).toEqual({
      path: "brand/Icon.SVG",
      role: "icon",
      type: "image/svg+xml",
    });
    // An unusable cover falls through to the icon.
    expect(coverPathOf({ kind: "package", cover: "cover.bmp", icon: "icon.webp" })?.role).toBe(
      "icon",
    );
  });

  it.each([
    "https://cdn.example.com/cover.png",
    "//cdn.example.com/cover.png",
    "data:image/png;base64,AAAA",
    "/etc/cover.png",
    "../cover.png",
    "assets/../../cover.png",
    "assets\\cover.png",
    "cover.html",
    "cover",
    "",
    "a\u0000.png",
    `${"a/".repeat(120)}cover.png`,
  ])("refuses %j", (cover) => {
    expect(coverPathOf({ kind: "package", cover })).toBeNull();
  });

  it("refuses a value that is not a string", () => {
    expect(coverPathOf({ kind: "package", cover: { path: "cover.png" }, icon: 3 })).toBeNull();
  });
});
