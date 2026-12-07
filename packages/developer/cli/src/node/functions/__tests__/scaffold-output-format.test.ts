/**
 * Stackra file contract:
 * Purpose: proves every file `stackra new service` and `stackra new package` write is already formatted: oxfmt, with
 *          the options of the starter's `.oxfmtrc.jsonc` (100 columns, JSONC without trailing commas, Markdown prose
 *          wrapped with `proseWrap: "always"`, its default package.json sort), returns each file unchanged. The
 *          consumer gate's `format` step ran the app's `oxfmt --check .` over a new service and failed on its
 *          AGENTS.md, README.md, package.json and turbo.jsonc (STA-2869); this holds the templates to the formatter
 *          for a plain and a `--data` service, a framework and a product package, and a description long enough
 *          to wrap.
 * Boundary: unit tier; formats in memory through oxfmt's API (the version the `quality` catalog pins) and writes
 *           nothing. A starter that changes its formatter options must change `STARTER_OPTIONS` with it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0007 (prose wraps at the code width); STA-2869.
 */
import { describe, expect, it } from "@stackra/testing";
import { format } from "oxfmt";

import { SCAFFOLD_PRINT_WIDTH } from "#node/constants/scaffold-print-width.constant";
import { packageTemplate } from "#node/functions/package-template.function";
import { serviceTemplate } from "#node/functions/service-template.function";
import type { TemplateFile } from "#node/types/template-file.type";

/** The starter's formatter options for one file: its `.oxfmtrc.jsonc` with the overrides for that file applied. */
function starterOptions(path: string): Parameters<typeof format>[2] {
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
 * Formats each file the way the app's `oxfmt --check .` reads it, under its member folder so `package.json` gets
 * the package.json sort, and returns the ones the formatter would change with their formatted text.
 */
async function unformatted(
  folder: string,
  files: readonly TemplateFile[],
): Promise<{ path: string; written: string; formatted: string }[]> {
  const changed: { path: string; written: string; formatted: string }[] = [];
  for (const file of files.filter((candidate) => FORMATTED.test(candidate.path))) {
    const path = `${folder}/${file.path}`;
    const result = await format(path, file.content, starterOptions(path));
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
    expect(await unformatted(`services/${options.name}`, serviceTemplate(options))).toEqual([]);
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
    expect(
      await unformatted(`packages/${options.category}/${options.name}`, packageTemplate(options)),
    ).toEqual([]);
  });
});
