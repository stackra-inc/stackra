/**
 * Stackra file contract:
 * Purpose: proves every file `stackra new service`, `stackra new package` and `stackra new seed-pack` write is
 *          already formatted: oxfmt, with the options of the starter's `.oxfmtrc.jsonc` (100 columns, JSONC without
 *          trailing commas, Markdown prose wrapped with `proseWrap: "always"`, its default package.json sort),
 *          returns each file unchanged. The consumer gate's `format` step ran the app's `oxfmt --check .` over a new
 *          service and failed on its AGENTS.md, README.md, package.json and turbo.jsonc (STA-2869); this holds the
 *          templates to the formatter for a plain and a `--data` service, a product package, a seed pack (its
 *          profile READMEs, with product names of many lengths moving the wrap of the paragraph that names the
 *          product), the workspace root a service in an empty folder gets (its catalogs in code-point order),
 *          descriptions long enough to wrap, and hostile ones moved across every break position (a `-`,
 *          `+`, `*`, `#`, `5.`, `2)` or `>` word that must not start a line, emoji, accents, escaped backticks and
 *          code spans with spaces). The `workspace:*` shapes (a member of the Stackra repository itself) are checked
 *          with the Stackra repository's own options: oxfmt's defaults at 100 columns, trailing commas in JSONC
 *          included.
 * Boundary: unit tier; formats in memory through oxfmt's API (the version the `quality` catalog pins) and writes
 *           nothing. A starter that changes its formatter options must change `starterOptions` with it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0007 (prose wraps at the code width); STA-2869.
 */
import { describe, expect, it } from "@stackra/testing";
import { format } from "oxfmt";

import { SCAFFOLD_PRINT_WIDTH } from "#node/constants/scaffold-print-width.constant";
import { packageTemplate } from "#node/functions/package-template.function";
import { seedPackTemplate } from "#node/functions/seed-pack-template.function";
import { serviceTemplate } from "#node/functions/service-template.function";
import { workspaceTemplate } from "#node/functions/workspace-template.function";
import type { TemplateFile } from "#node/types/template-file.type";

/** oxfmt's options for one file. */
type FormatOptions = Parameters<typeof format>[2];

/** The Stackra repository's own options: its `.oxfmtrc.jsonc` sets only the width (no overrides). */
const CORE_OPTIONS: FormatOptions = { printWidth: SCAFFOLD_PRINT_WIDTH };

/** The starter's formatter options for one file: its `.oxfmtrc.jsonc` with the overrides for that file applied. */
function starterOptions(path: string): FormatOptions {
  // `overrides` in the starter: JSONC carries no trailing comma, Markdown prose wraps at the print width.
  if (path.endsWith(".jsonc")) return { printWidth: SCAFFOLD_PRINT_WIDTH, trailingComma: "none" };
  if (path.endsWith(".md")) return { printWidth: SCAFFOLD_PRINT_WIDTH, proseWrap: "always" };
  return { printWidth: SCAFFOLD_PRINT_WIDTH };
}

/** The extensions oxfmt formats; `.gitignore` and `.gitkeep` are not among them. */
const FORMATTED = /\.(json|jsonc|md|ts|yaml)$/u;

/** A description of three sentences, so the README.md and AGENTS.md paragraphs that open with it wrap. */
const LONG =
  "Orders, carts and checkout for the storefront, with the payment hand-off and the refund rules. It owns the " +
  "order history every other service reads through its generated client. Reach for it before writing any order code.";

/**
 * Hostile descriptions: words that must never start a line (list markers, headings, quotes), emoji and accents (two
 * columns and one), an escaped backtick and code spans with spaces. Each is moved across every break position of
 * the first line by a run of short words in front of it.
 */
const HOSTILE = [
  "Payments - cards + refunds * coupons, up to 5. Then # tags and >= 24 ok, 2) second, ## two, ok.",
  "Café ✨ déjà vu © naïve 🚀 rocket ü ok, and more words to wrap the line past one hundred columns.",
  "Escaped \\` backtick and `code with spaces` and ``double ` tick`` then (`x`), done - ok > fine.",
].flatMap((tail) => Array.from({ length: 34 }, (_, shift) => `${"ab ".repeat(shift)}${tail}`));

/**
 * Formats each file the way the app's `oxfmt --check .` reads it (the Stackra repository's own check for a
 * `workspace:*` member), under its member folder so `package.json` gets the package.json sort, and returns the ones
 * the formatter would change with their formatted text. `only` narrows the files checked (by extension).
 */
async function unformatted(
  folder: string,
  files: readonly TemplateFile[],
  inStackra = false,
  only: RegExp = FORMATTED,
): Promise<{ path: string; written: string; formatted: string }[]> {
  const changed: { path: string; written: string; formatted: string }[] = [];
  for (const file of files.filter((candidate) => only.test(candidate.path))) {
    const path = `${folder}/${file.path}`;
    const options = inStackra ? CORE_OPTIONS : starterOptions(path);
    const result = await format(path, file.content, options);
    expect(result.errors, path).toEqual([]);
    if (result.code !== file.content)
      changed.push({ path, written: file.content, formatted: result.code });
  }
  return changed;
}

/** The service options of the consumer gate's `stackra new service gate-example --area app --data --summary ...`. */
const SERVICE = {
  name: "gate-example",
  pascal: "GateExample",
  description: "@stackra service gate-example.",
  area: "App",
  packageName: "@consumer-gate/service-gate-example",
  stackraVersion: "catalog:stackra",
  summary: "The consumer gate's example service: the fixture's action, model and migration.",
};

/** A product package, the shape `stackra new package` writes in an app. */
const PACKAGE = {
  name: "loyalty-kit",
  pascal: "LoyaltyKit",
  description: "@stackra package loyalty-kit.",
  category: "data",
  packageName: "@consumer-gate/loyalty-kit",
  stackraVersion: "catalog:stackra",
};

describe("the files stackra new writes pass the app's oxfmt --check (STA-2869)", () => {
  it.each([
    ["the consumer gate's --data service", { ...SERVICE, data: true }],
    ["a plain service", { ...SERVICE, data: false }],
    ["a service with a long description", { ...SERVICE, data: true, description: LONG }],
    [
      "a service in the Stackra repository",
      { ...SERVICE, packageName: "@figentra/service-gate-example", stackraVersion: "workspace:*" },
    ],
  ])("%s", async (_label, options) => {
    const inStackra = options.stackraVersion === "workspace:*";
    expect(
      await unformatted(`services/${options.name}`, serviceTemplate(options), inStackra),
    ).toEqual([]);
  });

  it.each([
    ["a product package", PACKAGE],
    ["a product package with a long description", { ...PACKAGE, description: LONG }],
    [
      "a framework package",
      { ...PACKAGE, packageName: "@stackra/loyalty-kit", stackraVersion: "workspace:*" },
    ],
    ["a package with a summary", { ...PACKAGE, summary: "Reach for it to reward repeat buyers." }],
  ])("%s", async (_label, options) => {
    const inStackra = options.stackraVersion === "workspace:*";
    expect(
      await unformatted(
        `packages/${options.category}/${options.name}`,
        packageTemplate(options),
        inStackra,
      ),
    ).toEqual([]);
  });

  // A seed pack sits at the workspace root (`seed-packs/<name>`); the product name moves where its README wraps.
  it.each<[string, string]>([
    ["a seed pack", "commerce"],
    ["a seed pack with a one-letter name", "a"],
    ["a seed pack with a long name", "regional-wholesale-distribution-and-logistics"],
    ...Array.from({ length: 30 }, (_, extra): [string, string] => [
      `a seed pack named ${String(extra + 2)} letters long`,
      "p".repeat(extra + 2),
    ]),
  ])("%s", async (_label, name) => {
    const pack = seedPackTemplate({ name, pascal: "Pack", description: LONG });
    expect(await unformatted(`seed-packs/${name}`, pack)).toEqual([]);
  });

  // `stackra new service` in an empty folder also writes the workspace root, with a catalog entry for each
  // `catalog:` dependency of the member: those maps must come out in the order oxfmt leaves them (STA-2869).
  it("a fresh workspace root for the --data service", async () => {
    const manifest = JSON.parse(
      serviceTemplate({ ...SERVICE, data: true }).find((file) => file.path === "package.json")
        ?.content ?? "{}",
    ) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const root = workspaceTemplate({
      cliVersion: "0.34.0",
      dependencies: { ...manifest.dependencies, ...manifest.devDependencies },
    });
    expect(await unformatted(".", root)).toEqual([]);
  });

  // Only the Markdown files carry the description in prose; the rest are checked above.
  it("fills hostile descriptions the way the formatter does, at every break position", async () => {
    for (const description of HOSTILE) {
      const service = serviceTemplate({ ...SERVICE, data: true, description });
      const pkg = packageTemplate({ ...PACKAGE, description });
      expect(await unformatted("services/gate-example", service, false, /\.md$/u)).toEqual([]);
      expect(await unformatted("packages/data/loyalty-kit", pkg, false, /\.md$/u)).toEqual([]);
    }
  });
});
