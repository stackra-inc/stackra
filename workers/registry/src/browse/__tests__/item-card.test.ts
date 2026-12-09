/**
 * Stackra file contract:
 * Purpose: unit tests of an item's card markup (STA-3826): the four bands in order (cover, body, action, footer) on
 *          every card whatever its text, the clamped summary, the install row with its icon Copy button and
 *          `aria-label`, the footer's version, kind, licence (open, Pro, proprietary) and date, the deprecated badge in
 *          the cover's corner, the declared cover or icon of an open package only, the namespace's "use" link and MCP
 *          snippet in the same one-row action, Arabic labels, and HTML escaping.
 * Boundary: test only; pure functions over in-file fixtures (no registry).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453; STA-3826.
 */
import { itemCard } from "#src/browse/item-card";
import type { CatalogueItem } from "#src/interfaces/catalogue-item.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/** A kind a namespace lists that the publish checks do not take yet (Tanel's app templates are D1 rows). */
const TEMPLATE = "template" as string as CatalogueItem["kind"];

/** An open, MIT package of `@stackra`. */
const ITEM: CatalogueItem = {
  name: "@stackra/core",
  scope: "@stackra",
  kind: "package",
  description: "The kernel every module boots on. It wires config, logging and the container.",
  latest: "0.4.2",
  distTags: { latest: "0.4.2" },
  access: "open",
  licence: "MIT",
  keywords: [],
  repository: null,
  homepage: null,
  publishedAt: "2026-12-08T10:00:00.000Z",
  deprecated: null,
  stackra: { kind: "package" },
};

/** A namespace with no kind settings: every item gets `pnpm add`. */
const BRAND: ScopeBrand = {
  scope: "@stackra",
  access: "open",
  licence: "open-source",
  title: { en: "Stackra", ar: "Stackra" },
  description: null,
  logoSvg: null,
  logoText: { en: "Stackra", ar: "Stackra" },
  accent: "oklch(0.546 0.03 252)",
  ink: null,
  paper: null,
  docsUrl: null,
  githubUrl: null,
  galleryUrl: null,
  owner: null,
  hosts: [],
  order: 1,
  kinds: {},
  counts: { package: 1 },
  items: 1,
};

/** The bands of a card, in document order, by their class. */
const bandsOf = (html: string): string[] =>
  [...html.matchAll(/^<div class="(cover|body|action|foot)"/gm)].map((match) => match[1] ?? "");

describe("itemCard", () => {
  it("has the same four bands, in order, whatever the item's text", () => {
    const long: CatalogueItem = {
      ...ITEM,
      name: "@stackra/an-unusually-long-package-name-that-would-wrap",
      description: "word ".repeat(400),
    };
    const bare: CatalogueItem = { ...ITEM, description: null, latest: null };
    for (const item of [ITEM, long, bare]) {
      const html = itemCard(item, "en", BRAND);
      expect(html.startsWith('<li class="card item-card">')).toBe(true);
      expect(bandsOf(html.replaceAll("><div", ">\n<div"))).toEqual([
        "cover",
        "body",
        "action",
        "foot",
      ]);
      // The summary paragraph is always there (empty when there is no text), so the body keeps its height.
      expect(html).toContain('<p class="summary" lang="en" dir="auto">');
    }
  });

  it("shows the first sentence only, never the full description", () => {
    const html = itemCard(ITEM, "en", BRAND);
    expect(html).toContain(">The kernel every module boots on.</p>");
    expect(html).not.toContain("It wires config");
    // The agent-facing `stackra.summary` never replaces the description; it fills in only when there is none.
    const agentText = { kind: "package", summary: "Use when a module boots." } as const;
    const both = itemCard({ ...ITEM, stackra: agentText }, "en");
    expect(both).toContain(">The kernel every module boots on.</p>");
    expect(both).not.toContain("Use when a module boots.");
    const onlySummary = itemCard({ ...ITEM, description: null, stackra: agentText }, "en");
    expect(onlySummary).toContain(">Use when a module boots.</p>");
  });

  it("gives the install row an icon Copy button with an accessible name", () => {
    const html = itemCard(ITEM, "en", BRAND);
    expect(html).toContain(
      '<div class="install"><code dir="ltr" tabindex="0">pnpm add @stackra/core</code>',
    );
    expect(html).toContain(
      '<button type="button" class="copy icon" data-copy="pnpm add @stackra/core"',
    );
    expect(html).toContain('aria-label="Copy the install command of @stackra/core"');
    expect(html).toContain('data-done="Copied"');
    expect(html).toContain('<svg class="icon-copy"');
    // The button holds only icons: no visible "Copy" text sits over the command.
    expect(html).not.toMatch(/<button[^>]*>Copy</);
    // Without a namespace the card still offers the default command.
    expect(itemCard(ITEM, "en")).toContain('data-copy="pnpm add @stackra/core"');
  });

  it("puts version, kind, licence and date in the footer", () => {
    const html = itemCard(ITEM, "en", BRAND);
    const foot = /<div class="foot">(.*)<\/div>/.exec(html)?.[1] ?? "";
    expect(foot).toContain('<span class="version" dir="ltr">v0.4.2</span>');
    expect(foot).toContain('<span class="badge kind">Package</span>');
    expect(foot).toContain('<span class="badge licence open">Open</span>');
    expect(foot).toContain(
      '<time datetime="2026-12-08T10:00:00.000Z" title="Updated">Dec 8, 2026</time>',
    );
  });

  it("labels the licence open, Pro or proprietary from data, never from the scope's name", () => {
    expect(itemCard({ ...ITEM, access: "licensed" }, "en", BRAND)).toContain(
      '<span class="badge licence pro">Pro</span>',
    );
    // A `commercial` namespace (such as @tanel) is proprietary even with an open-source-looking licence.
    expect(itemCard(ITEM, "en", { ...BRAND, licence: "commercial" })).toContain(
      '<span class="badge licence proprietary">Proprietary</span>',
    );
    for (const licence of ["UNLICENSED", "SEE LICENSE IN LICENSE", null])
      expect(itemCard({ ...ITEM, licence }, "en", BRAND)).toContain(
        '<span class="badge licence proprietary">',
      );
  });

  it("names the kind in one word per item", () => {
    expect(itemCard({ ...ITEM, kind: "mcp" }, "en", BRAND)).toContain(
      '<span class="badge kind">MCP server</span>',
    );
    expect(itemCard({ ...ITEM, kind: TEMPLATE }, "ar", BRAND)).toContain(
      '<span class="badge kind">قالب</span>',
    );
  });

  it("draws the generated cover with a monogram, and the deprecated badge in its corner", () => {
    const html = itemCard({ ...ITEM, deprecated: "use @stackra/kernel" }, "en", BRAND);
    expect(html).toContain('<div class="cover"><svg class="cover-art"');
    expect(html).toContain('<span class="cover-tile" dir="ltr" aria-hidden="true">C</span>');
    expect(html).toContain(
      '<span class="cover-corner"><span class="badge warn">Deprecated</span></span>',
    );
    expect(html).not.toContain("<img");
  });

  it("shows an open package's declared cover or icon from the cover route, never a Pro one's", () => {
    const cover = itemCard(
      { ...ITEM, stackra: { kind: "package", cover: "./assets/cover.png" } },
      "en",
      BRAND,
    );
    expect(cover).toContain(
      '<img class="cover-img" src="/-/stackra/v1/cover/@stackra/core/0.4.2" alt=""',
    );
    const icon = itemCard({ ...ITEM, stackra: { kind: "package", icon: "icon.svg" } }, "en", BRAND);
    expect(icon).toContain(
      '<span class="cover-tile has-icon" dir="ltr" aria-hidden="true"><img class="cover-icon"',
    );
    const pro = itemCard(
      { ...ITEM, access: "licensed", stackra: { kind: "package", cover: "cover.png" } },
      "en",
      BRAND,
    );
    expect(pro).not.toContain("<img");
    const remote = itemCard(
      { ...ITEM, stackra: { kind: "package", cover: "https://cdn.example.com/c.png" } },
      "en",
      BRAND,
    );
    expect(remote).not.toContain("<img");
  });

  it("keeps a namespace's use link and an MCP snippet to one row", () => {
    const tanel: ScopeBrand = {
      ...BRAND,
      kinds: {
        template: {
          label: null,
          install: null,
          use: { url: "https://app.tanel.figentra.com/new?template={name}", label: null },
        },
      },
    };
    const use = itemCard({ ...ITEM, kind: TEMPLATE, name: "@stackra/template-shop" }, "en", tanel);
    expect(use).toContain(
      '<div class="action"><a class="use" href="https://app.tanel.figentra.com/new?template=%40stackra%2Ftemplate-shop">Use</a></div>',
    );
    const mcp = itemCard({ ...ITEM, kind: "mcp", name: "@stackra/mcp-docs" }, "en", BRAND);
    // One line shown, the indented configuration copied.
    expect(mcp).toContain(
      '<code dir="ltr" tabindex="0">{&quot;mcpServers&quot;:{&quot;docs&quot;:{',
    );
    expect(mcp).toContain("&quot;mcpServers&quot;: {\n");
    expect(mcp).toContain('aria-label="Copy the MCP configuration of @stackra/mcp-docs"');
  });

  it("labels the Arabic card in Arabic and keeps the command left to right", () => {
    const html = itemCard(ITEM, "ar", BRAND);
    expect(html).toContain('href="/ar/package/@stackra/core"');
    expect(html).toContain('aria-label="نسخ أمر تثبيت @stackra/core"');
    expect(html).toContain('<span class="badge kind">حزمة</span>');
    expect(html).toContain('<span class="badge licence open">مفتوح</span>');
    expect(html).toContain('<code dir="ltr"');
  });

  it("escapes every value", () => {
    const html = itemCard(
      { ...ITEM, description: 'Bad <script>alert("x")</script>.', latest: '1"><b>' },
      "en",
      BRAND,
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("Bad &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;.");
    expect(html).not.toContain('1"><b>');
  });
});
