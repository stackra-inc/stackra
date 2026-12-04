/**
 * Stackra file contract:
 * Purpose: proves the records of this package say what the web `TabBar` is: the shared contract's comment, the native
 *          bar's header and the README each say that `TabBar` has a web form that floats as a pill by default, and no
 *          source file of the package still says the retired sentence of the earlier records.
 * Boundary: reads the contract file, the native bar, the README and every source file of `@stackra/ui` as text. ADR
 *           0317, which carries the same amendment, lives in `@stackra/docs`; no test of this package reads another
 *           member's files, so the ADR's text is checked by review and by `git grep`, not here.
 * Runtime: node
 * Governing contract: ADR 0317 (as amended on 2026-12-03); ADR 0022 (test placement); STA-3125.
 */
// Traces to STA-3125 (ADR 0317, amendment of 2026-12-03).
// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";

const PACKAGE = new URL("../../../../", import.meta.url);

/** A file of the package, as text. */
const read = (path: string): string => readFileSync(new URL(path, PACKAGE), "utf8");

// Built from parts so this file does not itself hold the sentence it guards against.
const RETIRED = ["no", "web", "form"].join(" ");

describe("the records of the web TabBar", () => {
  it("has a contract comment that says the web form exists and adds `position` and `variant`", () => {
    const contract = read("src/contracts/types/tab-bar-contract-props.type.ts");
    expect(contract).toContain("The web form lists the same items below `md`");
    expect(contract).toContain("the web-only `position` and `variant`");
    expect(contract).toContain("Runtime: isomorphic");
    expect(contract.toLowerCase()).not.toContain(RETIRED);
  });

  it("has a native header that points to the web form, a floating pill, and takes no variant", () => {
    const native = read("src/native/tab-bar/tab-bar.tsx");
    expect(native).toContain("The web form is a separate");
    expect(native).toContain("(`react/tab-bar`), a floating pill by default");
    expect(native).toContain("takes no `variant`");
    expect(native.toLowerCase()).not.toContain(RETIRED);
  });

  it("has a README that says TabBar exists on both runtimes and floats on the web", () => {
    const readme = read("README.md");
    expect(readme).toContain("`TabBar` exists on both");
    expect(readme).toContain("a floating pill by default");
    expect(readme).toContain('`variant="docked"` keeps');
    expect(readme).toContain("scroll-padding-block-end");
    expect(readme).toContain("viewport-fit=cover");
    expect(readme.toLowerCase()).not.toContain(RETIRED);
  });

  it("has no source file that still says the retired sentence", () => {
    const files = readdirSync(new URL("src/", PACKAGE), { recursive: true, encoding: "utf8" })
      .filter((path) => /\.(?:ts|tsx|md|mdx)$/.test(path))
      .map((path) => `src/${path}`);
    expect(files.length).toBeGreaterThan(100);
    const offenders = files.filter((path) => read(path).toLowerCase().includes(RETIRED));
    expect(offenders).toEqual([]);
  });
});
