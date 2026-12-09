/**
 * Stackra file contract:
 * Purpose: unit tests of `HEAD_LIB_TEMPLATE` (STA-3788), run as the module a generated site ships: `metaOf` turns
 *          each head tag `@stackra/seo` wrote into React Router's descriptors: the title, a `<meta>` by name or
 *          property (with its media query), a `<link>` with `hreflang` as React's `hrefLang`, and a JSON-LD block
 *          parsed back for `script:ld+json`; no head writes no descriptor.
 * Boundary: test only; the template is transpiled with TypeScript, written to a temporary folder and imported from
 *           there (its one import is a type, erased).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0301; STA-3788.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { describe, expect, it } from "@stackra/testing";
import ts from "typescript6";

import { HEAD_LIB_TEMPLATE } from "#core/templates/docs-site/head-lib.template";

/** The emitted module, transpiled and imported. */
async function load(): Promise<{ metaOf: (head: unknown) => unknown[] }> {
  const js = ts.transpileModule(HEAD_LIB_TEMPLATE, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const file = join(mkdtempSync(join(tmpdir(), "docs-head-")), "head.mjs");
  writeFileSync(file, js);
  return import(pathToFileURL(file).href) as Promise<{ metaOf: (head: unknown) => unknown[] }>;
}

describe("HEAD_LIB_TEMPLATE", () => {
  it("turns each head tag into React Router's descriptor", async () => {
    const { metaOf } = await load();
    expect(
      metaOf([
        { tag: "title", attributes: {}, text: "Install · Handbook" },
        { tag: "meta", attributes: { name: "description", content: "Install it." } },
        {
          tag: "meta",
          attributes: { property: "og:image", content: "https://docs.acme.test/og/install.png" },
        },
        {
          tag: "meta",
          attributes: {
            name: "theme-color",
            media: "(prefers-color-scheme: dark)",
            content: "#0B0D0F",
          },
        },
        { tag: "link", attributes: { rel: "canonical", href: "https://docs.acme.test/install" } },
        {
          tag: "link",
          attributes: {
            rel: "alternate",
            hreflang: "ar",
            href: "https://docs.acme.test/ar/install",
          },
        },
        {
          tag: "script",
          attributes: { type: "application/ld+json" },
          text: '{"@context":"https://schema.org","name":"\\u003cb\\u003e"}',
        },
      ]),
    ).toEqual([
      { title: "Install · Handbook" },
      { name: "description", content: "Install it." },
      { property: "og:image", content: "https://docs.acme.test/og/install.png" },
      { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#0B0D0F" },
      { tagName: "link", rel: "canonical", href: "https://docs.acme.test/install" },
      {
        tagName: "link",
        rel: "alternate",
        hrefLang: "ar",
        href: "https://docs.acme.test/ar/install",
      },
      { "script:ld+json": { "@context": "https://schema.org", name: "<b>" } },
    ]);
  });

  it("writes nothing for a path with no head", async () => {
    expect((await load()).metaOf(undefined)).toEqual([]);
  });
});
