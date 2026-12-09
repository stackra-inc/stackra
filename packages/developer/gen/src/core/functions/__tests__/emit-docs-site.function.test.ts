/**
 * Stackra file contract:
 * Purpose: unit tests of `emitDocsSite`: a clean source gives `docs.json` (owned keys, `raw` passed through, folders
 *          expanded `index` first, assets under `/assets/`), the pages at the site root, the snippets, the asset copies,
 *          `llms.txt` in navigation order and an API reference tab from a service manifest; and each refusal
 *          (`docs_source_misplaced`, `docs_page_outside`, `docs_page_missing`, `docs_page_unlisted`,
 *          `docs_asset_missing`, `docs_asset_unreferenced`, `docs_owned_key`, `docs_service_unknown`) returns nothing
 *          to write; with `locales`, translations served under their locale with a page tree, font and interface
 *          strings per locale, an untranslated page only warned, and an orphan translation, a page in a locale's
 *          folder and malformed locales refused, while an empty `locales` leaves the site byte-identical; and with a
 *          docs member's `source`, the refusals and generated-file headers name `content/`, `docs.yaml` and
 *          `content/**\/meta.json`.
 * Boundary: test only; plain inputs, no file system.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0002 (2026-10-27 amendment); STA-1316.
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { DOCS_SITE_SEO_KIT as seo } from "#core/__tests__/fixtures/docs-site-seo-kit.fixture";
import { DOCS_MEMBER_SOURCE } from "#core/constants/docs-member-source.constant";
import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { emitDocsSite } from "#core/functions/emit-docs-site.function";
import type { DocsSiteInput } from "#core/types/docs-site-input.type";

const CONFIG: DocsSiteInput["config"] = {
  name: "Handbook",
  description: "The handbook.",
  url: "https://docs.acme.test",
  theme: "mint",
  colors: { primary: "#0B0D0F" },
  logo: { light: "logo/light.svg", dark: "logo/dark.svg", href: "/" },
  favicon: "favicon.svg",
  navigation: [
    {
      tab: "Guides",
      // oxlint-disable-next-line stackra/no-raw-key-literal -- reason: a Mintlify (Lucide) icon name in docs.json, not a Stackra icon key
      icon: "book-open",
      groups: [
        { group: "Start", pages: ["index", "quickstart"] },
        { group: "Decisions", pages: [{ folder: "adr" }] },
      ],
    },
  ],
  apiReference: [],
  redirects: [],
  raw: { fonts: { family: "Geist" } },
};

const page = (title: string, body = ""): string =>
  `---\ntitle: "${title}"\ndescription: "About ${title}."\n---\n\n${body}\n`;

const FILES: DocsSiteInput["files"] = [
  { path: "config/docs.config.ts" },
  { path: "docs/index.mdx", content: page("Introduction", "![hero](/assets/hero.png)") },
  { path: "docs/quickstart.mdx", content: page("Quickstart", '<Snippet file="steps.mdx" />') },
  { path: "docs/adr/0002-docs.mdx", content: page("0002") },
  { path: "docs/adr/0001-layout.mdx", content: page("0001") },
  { path: "docs/adr/index.mdx", content: page("Decisions") },
  { path: "assets/hero.png" },
  { path: "assets/logo/light.svg" },
  { path: "assets/logo/dark.svg" },
  { path: "assets/favicon.svg" },
  { path: "assets/brand/NOTICE" },
  { path: "snippets/steps.mdx", content: "1. Install\n" },
];

const run = (patch: Partial<DocsSiteInput> = {}) =>
  emitDocsSite({ config: CONFIG, files: FILES, services: [], ...patch });

const codes = (patch: Partial<DocsSiteInput>) => run(patch).errors.map((error) => error.code);

describe("emitDocsSite", () => {
  it("assembles a clean source", () => {
    const site = run();
    expect(site.errors).toEqual([]);
    expect(site.files.map((file) => file.path)).toEqual([
      "adr/0001-layout.mdx",
      "adr/0002-docs.mdx",
      "adr/index.mdx",
      "docs.json",
      "index.mdx",
      "llms.txt",
      "quickstart.mdx",
      "snippets/steps.mdx",
    ]);
    expect(site.copies.map((copy) => copy.to)).toEqual([
      "assets/brand/NOTICE",
      "assets/favicon.svg",
      "assets/hero.png",
      "assets/logo/dark.svg",
      "assets/logo/light.svg",
    ]);
    const docs = JSON.parse(site.files.find((file) => file.path === "docs.json")?.content ?? "{}");
    expect(Object.keys(docs)).toEqual([
      "$schema",
      "theme",
      "name",
      "description",
      "colors",
      "logo",
      "favicon",
      "fonts",
      "navigation",
    ]);
    expect(docs.logo).toEqual({
      light: "/assets/logo/light.svg",
      dark: "/assets/logo/dark.svg",
      href: "/",
    });
    expect(docs.favicon).toBe("/assets/favicon.svg");
    expect(docs.navigation.tabs[0].groups[1].pages).toEqual([
      "adr/index",
      "adr/0001-layout",
      "adr/0002-docs",
    ]);
  });

  it("writes llms.txt in navigation order with clean URLs", () => {
    const llms = run().files.find((file) => file.path === "llms.txt")?.content;
    expect(llms).toBe(
      [
        "# Handbook",
        "",
        "> The handbook.",
        "",
        "- [Introduction](/): About Introduction.",
        "- [Quickstart](/quickstart): About Quickstart.",
        "- [Decisions](/adr): About Decisions.",
        "- [0001](/adr/0001-layout): About 0001.",
        "- [0002](/adr/0002-docs): About 0002.",
        "",
      ].join("\n"),
    );
  });

  it("adds the API reference of a consumed service", () => {
    const manifest = {
      member: "orders",
      package: "@acme/service-orders",
      actions: [],
      schemas: {},
    };
    const site = run({
      config: { ...CONFIG, apiReference: ["orders"] },
      services: [{ member: "orders", manifest: manifest as unknown as StackraManifest }],
    });
    expect(site.errors).toEqual([]);
    expect(site.files.map((file) => file.path)).toContain("api-reference/orders/openapi.json");
    const docs = JSON.parse(site.files.find((file) => file.path === "docs.json")?.content ?? "{}");
    expect(docs.navigation.tabs.at(-1)).toEqual({
      tab: "API reference",
      // oxlint-disable-next-line stackra/no-raw-key-literal -- reason: a Mintlify (Lucide) icon name in docs.json, not a Stackra icon key
      icon: "code",
      groups: [{ group: "orders", openapi: "api-reference/orders/openapi.json" }],
    });
  });

  it("refuses a docs.json, a README.md and a stray file under src/", () => {
    expect(
      codes({
        files: [
          ...FILES,
          { path: "docs.json" },
          { path: "docs/README.md", content: "" },
          { path: "llms.txt" },
          { path: "docs/diagram.png" },
        ],
      }),
    ).toEqual([
      "docs_source_misplaced",
      "docs_source_misplaced",
      "docs_source_misplaced",
      "docs_source_misplaced",
    ]);
  });

  it("refuses a page outside src/docs", () => {
    expect(codes({ files: [...FILES, { path: "guide.mdx", content: "" }] })).toEqual([
      "docs_page_outside",
    ]);
  });

  it("refuses a missing and an unlisted page", () => {
    const missing = run({
      config: {
        ...CONFIG,
        navigation: [
          {
            tab: "Guides",
            groups: [{ group: "Start", pages: ["index", "nowhere", { folder: "adr" }] }],
          },
        ],
      },
      files: [...FILES, { path: "docs/orphan.mdx", content: page("Orphan") }],
    });
    expect(missing.errors.map((error) => [error.code, error.subject])).toEqual([
      ["docs_page_missing", "nowhere"],
      ["docs_page_unlisted", "orphan"],
      ["docs_page_unlisted", "quickstart"],
    ]);
    expect(missing.files).toEqual([]);
  });

  it("refuses a missing favicon and the unreferenced assets (the old favicon too), but not a NOTICE", () => {
    expect(
      codes({
        config: { ...CONFIG, favicon: "gone.svg" },
        files: [...FILES, { path: "assets/unused.png" }],
      }),
    ).toEqual(["docs_asset_missing", "docs_asset_unreferenced", "docs_asset_unreferenced"]);
  });

  it("refuses an owned key in raw and an unknown API reference service", () => {
    expect(
      codes({ config: { ...CONFIG, raw: { navigation: {} }, apiReference: ["billing"] } }),
    ).toEqual(["docs_owned_key", "docs_service_unknown"]);
  });
});

describe("emitDocsSite with the fumadocs renderer", () => {
  const FUMADOCS_FILES: DocsSiteInput["files"] = [
    { path: "config/docs.config.ts" },
    {
      path: "docs/index.mdx",
      content: page("Introduction", "![hero](/assets/hero.png)\n\n<Note>Read this first.</Note>"),
    },
    {
      path: "docs/quickstart.mdx",
      content: page(
        "Quickstart",
        [
          'import Steps from "/snippets/steps.mdx";',
          "",
          "<Steps />",
          "",
          "```mdx",
          'import Steps from "/snippets/steps.mdx";',
          "<Widget />",
          "```",
          "",
          "Write `Array<Order>` as code.",
        ].join("\n"),
      ),
    },
    { path: "docs/adr/0002-docs.mdx", content: page("0002") },
    { path: "docs/adr/0001-layout.mdx", content: page("0001") },
    { path: "docs/adr/index.mdx", content: page("Decisions") },
    { path: "assets/hero.png" },
    { path: "assets/logo/light.svg" },
    { path: "assets/logo/dark.svg" },
    { path: "assets/favicon.svg" },
    { path: "snippets/steps.mdx", content: "<Tip>Install first.</Tip>\n" },
  ];

  /** STA-3932: `@stackra/seo` is an optional peer of gen; the node side loads it and hands it in. */
  it("refuses to write a Fumadocs site with no SEO kit, and names the loader", () => {
    expect(() =>
      emitDocsSite({ config: CONFIG, files: FUMADOCS_FILES, services: [] }, "fumadocs"),
    ).toThrow(/loadDocsSiteSeo/);
  });

  const fumadocs = (patch: Partial<DocsSiteInput> = {}) =>
    emitDocsSite(
      { config: CONFIG, files: FUMADOCS_FILES, services: [], seo, ...patch },
      "fumadocs",
    );

  const fumadocsCodes = (patch: Partial<DocsSiteInput>) =>
    fumadocs(patch).errors.map((error) => error.code);

  const text = (site: ReturnType<typeof fumadocs>, path: string): string =>
    site.files.find((file) => file.path === path)?.content ?? "";

  it("assembles the Fumadocs site, and no docs.json", () => {
    const site = fumadocs();
    expect(site.errors).toEqual([]);
    expect(site.files.map((file) => file.path)).toEqual([
      "app/app.css",
      "app/components/footer.tsx",
      "app/components/search-from-url.tsx",
      "app/components/search.tsx",
      "app/entry.server.tsx",
      "app/icons.ts",
      "app/lib/head.ts",
      "app/lib/layout.tsx",
      "app/lib/source.ts",
      "app/mdx-components.tsx",
      "app/root.tsx",
      "app/routes.ts",
      "app/routes/not-found.tsx",
      "app/routes/page.tsx",
      "app/routes/search.ts",
      "app/seo.json",
      "app/site.json",
      "app/theme.css",
      "content/adr/0001-layout.mdx",
      "content/adr/0002-docs.mdx",
      "content/adr/index.mdx",
      "content/index.mdx",
      "content/quickstart.mdx",
      "public/_redirects",
      "public/llms-full.txt",
      "public/llms.txt",
      "public/robots.txt",
      "public/site.webmanifest",
      "public/sitemap.xml",
      "react-router.config.ts",
      "snippets/steps.mdx",
      "tsconfig.json",
      "vite.config.ts",
    ]);
    expect(site.copies.map((copy) => copy.to)).toEqual([
      "public/assets/favicon.svg",
      "public/assets/hero.png",
      "public/assets/logo/dark.svg",
      "public/assets/logo/light.svg",
    ]);
    expect(fumadocs()).toEqual(site);
  });

  /** The splat does not match "/"; without the index route the home page prerendered as an empty shell. */
  it("routes the site root to the page module and fails a build that prerenders a bare shell", () => {
    const site = fumadocs();
    const routes = text(site, "app/routes.ts");
    const config = text(site, "react-router.config.ts");
    expect(routes).toContain('index("routes/page.tsx", { id: "routes/home" })');
    expect(routes.indexOf("index(")).toBeLessThan(routes.indexOf('route("*"'));
    expect(config).toContain("<title>([^<]*)<[/]title>");
    expect(config).toContain("throw new Error(");
  });

  /**
   * STA-3395: 404.html is served at every unknown path, where the client matches the splat. A "/404" route of its own
   * made the client hydrate a different route than the prerendered one (React error #418, then the error screen), so
   * the 404 page is the page route with no page: prerendered from /404 through the splat, the route the client matches.
   */
  it("renders the 404 page from the page route, with no route of its own", () => {
    const site = fumadocs();
    const routes = text(site, "app/routes.ts");
    const route = text(site, "app/routes/page.tsx");
    const config = text(site, "react-router.config.ts");
    expect(routes).not.toContain('route("404"');
    expect(routes).toContain('route("*", "routes/page.tsx")');
    expect(route).toContain('import NotFound from "./not-found";');
    expect(route).toContain('const NOT_FOUND_PATH = "404";');
    expect(route).toContain(
      'if (slugs.join("/") === NOT_FOUND_PATH) return { path: null, head: [] };',
    );
    expect(route).toContain("if (loaderData.path === null) return <NotFound />;");
    // Any other path with no page still throws a 404, so a listed page that lost its file fails the prerender.
    expect(route).toContain('throw new Response("Not found", { status: 404 });');
    expect(config).toContain('"/404"');
    expect(config).toContain(
      'renameSync(join(client, "404", "index.html"), join(client, "404.html"));',
    );
  });

  /**
   * "Figentra Geo · Figentra Geo": the home page's own words are the site's name, so it is titled by them alone. Since
   * STA-3788 the title is part of the page's head in app/seo.json, which the route's meta export writes.
   */
  it("titles the home page by its own words and fails a build whose title repeats a part", () => {
    const site = fumadocs();
    const heads = JSON.parse(text(site, "app/seo.json")) as Record<
      string,
      { tag: string; text?: string }[]
    >;
    const route = text(site, "app/routes/page.tsx");
    const config = text(site, "react-router.config.ts");
    expect(heads["/"]?.[0]).toEqual({ tag: "title", attributes: {}, text: "Introduction" });
    expect(heads["/quickstart"]?.[0]).toEqual({
      tag: "title",
      attributes: {},
      text: "Quickstart · Handbook",
    });
    expect(route).toContain("export function meta(");
    expect(route).not.toContain("<title>");
    expect(config).toContain('title.split(" · ")');
    expect(config).toContain("titles repeat a part: ");
  });

  /**
   * STA-3773: the Stackra docs' full-text index was 34.3 MiB, and a Worker serves no file of 25 MiB or more, so the
   * deploy failed with "Asset too large". The index keeps the opening of each page and no sort tables, the fetcher copy
   * React Router writes beside it is dropped, and the build fails on any file a Worker could not serve.
   */
  it("keeps the search index small and fails a build with a file a Worker cannot serve", () => {
    const site = fumadocs();
    const search = text(site, "app/routes/search.ts");
    const config = text(site, "react-router.config.ts");
    expect(search).toContain("sort: { enabled: false },");
    expect(search).toContain("const MAX_CONTENTS = 8;");
    expect(search).toContain("contents: full.contents.slice(0, MAX_CONTENTS)");
    expect(search).toContain("headings: full.headings,");
    expect(config).toContain('rmSync(join(client, "api", "search.data"), { force: true });');
    expect(config).toContain("const MAX_ASSET_BYTES = 25 * 1024 * 1024;");
    expect(config).toContain('readdirSync(client, { recursive: true, encoding: "utf8" })');
    expect(config).toContain("bytes >= MAX_ASSET_BYTES");
    expect(config).toContain("files of 25 MiB or more, which a Worker cannot serve: ");
  });

  it("writes the navigation as a page tree, and every page path to prerender", () => {
    const site = JSON.parse(text(fumadocs(), "app/site.json"));
    expect(Object.keys(site)).toEqual([
      "name",
      "description",
      "logo",
      "favicon",
      "origin",
      "icons",
      "links",
      "footer",
      "layout",
      "paths",
      "tree",
    ]);
    expect(site.paths).toEqual(["/", "/adr", "/adr/0001-layout", "/adr/0002-docs", "/quickstart"]);
    expect(site.logo).toEqual({
      light: "/assets/logo/light.svg",
      dark: "/assets/logo/dark.svg",
      href: "/",
    });
    expect(site.tree).toEqual({
      name: "Handbook",
      children: [
        {
          $id: "tab.0",
          type: "folder",
          name: "Guides",
          root: true,
          children: [
            { $id: "tab.0.0", type: "separator", name: "Start" },
            { type: "page", name: "Introduction", url: "/" },
            { type: "page", name: "Quickstart", url: "/quickstart" },
            { $id: "tab.0.1", type: "separator", name: "Decisions" },
            { type: "page", name: "Decisions", url: "/adr" },
            { type: "page", name: "0001", url: "/adr/0001-layout" },
            { type: "page", name: "0002", url: "/adr/0002-docs" },
          ],
        },
      ],
    });
  });

  it("keeps llms.txt as the Mintlify site had it, and adds llms-full.txt and the redirects", () => {
    const site = fumadocs({
      config: { ...CONFIG, redirects: [{ from: "/licensing", to: "/quickstart" }] },
    });
    expect(text(site, "public/llms.txt")).toBe(
      run().files.find((file) => file.path === "llms.txt")?.content,
    );
    const full = text(site, "public/llms-full.txt");
    expect(full.startsWith("# Handbook\n\n# Introduction\n\nSource: /\n\n![hero]")).toBe(true);
    expect(full).toContain("# 0002\n\nSource: /adr/0002-docs\n");
    expect(text(site, "public/_redirects")).toBe("/licensing /quickstart 301\n");
  });

  it("turns a snippet import into an include, outside code only", () => {
    const quickstart = text(fumadocs(), "content/quickstart.mdx");
    expect(quickstart).toContain("<include>../snippets/steps.mdx</include>");
    expect(quickstart.slice(0, quickstart.indexOf("```"))).not.toContain("import Steps");
    expect(quickstart).toContain(
      '```mdx\nimport Steps from "/snippets/steps.mdx";\n<Widget />\n```',
    );
  });

  it("writes the colours and the Mintlify component map", () => {
    const site = fumadocs();
    expect(text(site, "app/theme.css")).toContain("--color-fd-primary: #0B0D0F;");
    const map = text(site, "app/mdx-components.tsx");
    for (const name of [
      "Callout",
      "Cards",
      "Note",
      "Info",
      "Tip",
      "Warning",
      "Danger",
      "Check",
      "Card",
      "CardGroup",
      "Steps",
      "Step",
      "Tabs",
      "Tab",
      "Accordion",
      "AccordionGroup",
      "Frame",
      "CodeGroup",
    ])
      expect(map).toMatch(new RegExp(`^  ${name}[:,]`, "m"));
    expect(text(site, "vite.config.ts").startsWith("// generated by stackra gen")).toBe(true);
  });

  it("draws the cards and callouts with the Stackra design system (STA-3788)", () => {
    const map = text(fumadocs(), "app/mdx-components.tsx");
    expect(map).toContain('import { Alert, Card, Grid, Icon } from "@stackra/ui/react";');
    expect(map).toContain('import { IconRegistryProvider } from "@stackra/icons/react";');
    expect(map).toContain('import { DOCS_ICONS } from "./icons";');
    expect(map).not.toContain("fumadocs-ui/components/card");
    expect(map).not.toContain("fumadocs-ui/components/callout");
    // Fumadocs' own names and the Mintlify ones reach the same Stackra parts, after the defaults they replace.
    expect(map.indexOf("...defaultMdxComponents")).toBeLessThan(
      map.indexOf("Callout: StackraCallout"),
    );
    for (const line of [
      "  Callout: StackraCallout,",
      "  Cards: CardGrid,",
      "  Card: StackraCard,",
      "  CardGroup: CardGrid,",
      '  Note: callout("accent"),',
      '  Info: callout("default"),',
      '  Tip: callout("success", "lightbulb"),',
      '  Warning: callout("warning"),',
      '  Danger: callout("danger"),',
      '  Check: callout("success"),',
    ])
      expect(map).toContain(line);
    // A linked card is one link stretched over the card, the title its name; the card shows its hover and focus.
    expect(map).toContain('data-slot="card-link"');
    expect(map).toContain("after:absolute after:inset-0");
    expect(map).toContain("has-[[data-slot=card-link]:focus-visible]:outline-focus");
    expect(map).toContain("<Card.Title level={3}>");
    // React Aria reads the page's locale, so a reading-way icon mirrors on an Arabic page.
    expect(map).toContain('<I18nProvider locale={locale ?? "en"}>');
  });

  it("styles the site with the Stackra theme under Fumadocs' own (STA-3788)", () => {
    const css = text(fumadocs(), "app/app.css");
    const at = (line: string): number => {
      expect(css).toContain(line);
      return css.indexOf(line);
    };
    // The layer comes first, so it is the lowest; the theme's variables go in it, the component rules do not.
    expect(at("@layer stackra-theme;")).toBeLessThan(at('@import "tailwindcss";'));
    expect(at('@import "fumadocs-ui/css/preset.css";')).toBeLessThan(
      at('@import "@heroui/styles/themes/shared/theme.css";'),
    );
    at('@import "@heroui/styles/themes/default/variables.css" layer(stackra-theme);');
    at('@import "@stackra/tokens/themes/stackra/web.css" layer(stackra-theme);');
    at('@import "@heroui/styles/components/card.css" layer(components);');
    at('@import "@heroui/styles/components/alert.css" layer(components);');
    at('@source inline("grid min-w-0 gap-4 [:where(&>*)]:min-w-0");');
    // Tailwind's own radius scale after HeroUI's, and the Stackra radius on the two parts.
    expect(at('@import "@heroui/styles/themes/shared/theme.css";')).toBeLessThan(
      at("  --radius-xl: 0.75rem;"),
    );
    at("    border-radius: var(--radius-card);");
    at("    border-radius: var(--radius-container);");
    expect(css).not.toContain('@import "@heroui/styles";');
  });

  it("registers the Lucide icons the pages and snippets name, and no icon shown as code (STA-3788)", () => {
    const site = fumadocs({
      files: [
        ...FUMADOCS_FILES.filter((file) => file.path !== "docs/adr/0002-docs.mdx"),
        {
          path: "docs/adr/0002-docs.mdx",
          content: page(
            "0002",
            [
              "<CardGroup cols={2}>",
              '  <Card title="Start" icon="rocket" href="/quickstart">Begin.</Card>',
              "  <Card title='Fork' icon='git-fork'>Copy.</Card>",
              '  <Card title="Odd" icon="fa-solid fa-map">Skipped.</Card>',
              "</CardGroup>",
              "",
              "```mdx",
              '<Card title="Shown" icon="ghost" />',
              "```",
            ].join("\n"),
          ),
        },
      ],
    });
    expect(site.errors).toEqual([]);
    const icons = text(site, "app/icons.ts");
    expect(icons.startsWith("// generated by stackra gen")).toBe(true);
    expect(icons).toContain('import * as lucide from "@stackra/icons/react/lucide-icons";');
    expect(icons).toContain(
      '  "git-fork": lucide.GitFork,\n  "lightbulb": lucide.Lightbulb,\n  "rocket": lucide.Rocket,',
    );
    expect(icons).not.toContain("ghost");
    expect(icons).not.toContain("fa-solid");
  });

  it("adds a page for the API reference of a consumed service", () => {
    const manifest = {
      member: "orders",
      package: "@acme/service-orders",
      actions: [],
      schemas: {},
    };
    const site = fumadocs({
      config: { ...CONFIG, apiReference: ["orders"] },
      services: [{ member: "orders", manifest: manifest as unknown as StackraManifest }],
    });
    expect(site.errors).toEqual([]);
    expect(site.files.map((file) => file.path)).toEqual(
      expect.arrayContaining([
        "content/api-reference/orders.mdx",
        "public/api-reference/orders/openapi.json",
      ]),
    );
    expect(JSON.parse(text(site, "app/site.json")).paths).toContain("/api-reference/orders");
  });

  it("refuses an unknown component, but not an imported one or one in code", () => {
    const refused = fumadocs({
      files: [
        ...FUMADOCS_FILES,
        { path: "docs/extra.mdx", content: page("Extra", "<Widget />\n\n<Panel.Body />") },
      ],
      config: {
        ...CONFIG,
        navigation: [
          {
            tab: "Guides",
            groups: [
              { group: "Start", pages: ["index", "quickstart", "extra", { folder: "adr" }] },
            ],
          },
        ],
      },
    });
    expect(refused.errors.map((error) => [error.code, error.subject])).toEqual([
      ["docs_component_unknown", "Widget"],
      ["docs_component_unknown", "Panel"],
    ]);
    expect(refused.files).toEqual([]);
    const imported = fumadocs({
      files: [
        ...FUMADOCS_FILES,
        {
          path: "docs/extra.mdx",
          content: page("Extra", 'import { Chart, type Row } from "@acme/charts";\n\n<Chart />'),
        },
      ],
      config: {
        ...CONFIG,
        navigation: [
          {
            tab: "Guides",
            groups: [
              { group: "Start", pages: ["index", "quickstart", "extra", { folder: "adr" }] },
            ],
          },
        ],
      },
    });
    expect(imported.errors).toEqual([]);
  });

  it("refuses a redirect from a page and one to nowhere, and an owned layout key", () => {
    expect(
      fumadocsCodes({
        config: {
          ...CONFIG,
          raw: { nav: {} },
          redirects: [
            { from: "/quickstart", to: "/" },
            { from: "/old", to: "/gone" },
            { from: "/site", to: "https://example.com" },
          ],
        },
      }),
    ).toEqual(["docs_owned_key", "docs_redirect_shadows_page", "docs_redirect_target_missing"]);
  });

  it("names a docs member's own source in its refusals and generated-file headers (ADR 0514, 2026-11-09)", () => {
    const refused = fumadocs({
      source: DOCS_MEMBER_SOURCE,
      config: { ...CONFIG, favicon: "gone.svg" },
      files: [
        ...FUMADOCS_FILES,
        { path: "docs/orphan.mdx", content: page("Orphan") },
        { path: "docs/diagram.png" },
      ],
    });
    expect(refused.errors.map((error) => [error.code, error.file, error.fix])).toEqual([
      [
        "docs_source_misplaced",
        "content/diagram.png",
        "move it to content/assets/ and reference it as /assets/diagram.png",
      ],
      [
        "docs_page_unlisted",
        "content/orphan.mdx",
        'list "orphan" (or its folder) in a group of content/**/meta.json, or delete the page',
      ],
      [
        "docs_asset_missing",
        "docs.yaml",
        "add content/assets/gone.svg, or name an asset that exists",
      ],
      [
        "docs_asset_unreferenced",
        "content/assets/favicon.svg",
        "reference it as /assets/favicon.svg, or delete it",
      ],
    ]);

    const site = fumadocs({ source: DOCS_MEMBER_SOURCE });
    expect(site.errors).toEqual([]);
    expect(text(site, "app/theme.css").split("\n")[0]).toBe(
      `/* ${GENERATED_NOTICE}; from docs.yaml */`,
    );
    expect(text(site, "app/root.tsx").split("\n")[0]).toBe(
      `// ${GENERATED_NOTICE}; from docs.yaml`,
    );
    expect(text(fumadocs(), "app/root.tsx").split("\n")[0]).toBe(
      `// ${GENERATED_NOTICE}; from src/config/docs.config.ts`,
    );
    expect(site.copies).toEqual(fumadocs().copies);
  });
});

/** A Fumadocs site in English and Arabic: the home page and the quickstart translated, the decisions not. */
describe("emitDocsSite with locales", () => {
  const LOCALES: NonNullable<DocsSiteInput["config"]["locales"]> = [
    { code: "en", label: "English", default: true },
    { code: "ar", label: "العربية", dir: "rtl", labels: { Guides: "الأدلة", Start: "البداية" } },
  ];
  const FILES_EN_AR: DocsSiteInput["files"] = [
    { path: "config/docs.config.ts" },
    { path: "docs/index.mdx", content: page("Introduction", "![hero](/assets/hero.png)") },
    { path: "docs/index.ar.mdx", content: page("مقدمة", "اقرأ <bdi>RAGI2929</bdi> أولًا.") },
    { path: "docs/quickstart.mdx", content: page("Quickstart") },
    { path: "docs/quickstart.ar.mdx", content: page("البدء السريع") },
    { path: "docs/adr/0001-layout.mdx", content: page("0001") },
    { path: "docs/adr/index.mdx", content: page("Decisions") },
    { path: "assets/hero.png" },
    { path: "assets/logo/light.svg" },
    { path: "assets/logo/dark.svg" },
    { path: "assets/favicon.svg" },
  ];
  const site = (patch: Partial<DocsSiteInput["config"]> = {}, files = FILES_EN_AR) =>
    emitDocsSite(
      { config: { ...CONFIG, raw: {}, locales: LOCALES, ...patch }, files, services: [], seo },
      "fumadocs",
    );
  const text = (result: ReturnType<typeof site>, path: string): string =>
    result.files.find((file) => file.path === path)?.content ?? "";

  /** An empty `locales` is the single-language site, byte for byte. */
  it("keeps a single-language site byte-identical when locales is empty", () => {
    const files = FILES_EN_AR.filter((file) => !file.path.includes(".ar."));
    expect(site({ locales: [] }, files)).toEqual(
      emitDocsSite({ config: { ...CONFIG, raw: {} }, files, services: [], seo }, "fumadocs"),
    );
  });

  /** Translations become pages under their locale; the shell switches to the multi-language files. */
  it("serves each translation under its locale, with the multi-language shell", () => {
    const result = site();
    expect(result.errors).toEqual([]);
    expect(result.files.map((file) => file.path)).toEqual([
      "app/app.css",
      "app/components/footer.tsx",
      "app/components/search-from-url.tsx",
      "app/components/search.tsx",
      "app/entry.server.tsx",
      "app/icons.ts",
      "app/lib/head.ts",
      "app/lib/layout.tsx",
      "app/lib/locale.ts",
      "app/lib/source.ts",
      "app/mdx-components.tsx",
      "app/root.tsx",
      "app/routes.ts",
      "app/routes/not-found.tsx",
      "app/routes/page.tsx",
      "app/routes/search.ts",
      "app/seo.json",
      "app/site.json",
      "app/theme.css",
      "content/adr/0001-layout.mdx",
      "content/adr/index.mdx",
      "content/ar/index.mdx",
      "content/ar/quickstart.mdx",
      "content/index.mdx",
      "content/quickstart.mdx",
      "public/_redirects",
      "public/llms-full.txt",
      "public/llms.txt",
      "public/robots.txt",
      "public/site.webmanifest",
      "public/sitemap.xml",
      "react-router.config.ts",
      "tsconfig.json",
      "vite.config.ts",
    ]);
    expect(text(result, "content/ar/index.mdx")).toContain("<bdi>RAGI2929</bdi>");
    expect(text(result, "app/root.tsx")).toContain("dir={locale.dir}");
    // The switch's action is read under Fumadocs's own key (STA-3395), and the 404 page keeps the default locale at
    // every path, so its one 404.html hydrates as itself under /ar too.
    expect(text(result, "app/root.tsx")).toContain(
      'const CHOOSE_LANGUAGE_KEY = "Choose a language(language switcher)";',
    );
    expect(text(result, "app/root.tsx")).not.toContain("chooseLanguage");
    expect(text(result, "app/root.tsx")).toContain(
      'const locale = page?.path === null ? localeOf("/") : localeOf(pathname);',
    );
    expect(text(result, "app/routes.ts")).not.toContain('route("404"');
    expect(text(result, "app/routes/page.tsx")).toContain(
      "if (loaderData.path === null) return <NotFound />;",
    );
    expect(text(result, "app/lib/layout.tsx")).toContain("i18n: true");
    expect(text(result, "app/theme.css")).toContain(
      'html[lang="ar"] body {\n  font-family: "IBM Plex Sans Arabic", ui-sans-serif, system-ui, sans-serif;',
    );
    // llms.txt stays the default locale's.
    expect(text(result, "public/llms.txt")).not.toContain("/ar");
  });

  /** One tree per locale: translated pages under /ar with their own titles, the rest linking to English. */
  it("writes the locales, a page tree per locale and every path to prerender", () => {
    const json = JSON.parse(text(site(), "app/site.json"));
    expect(Object.keys(json)).toEqual([
      "name",
      "description",
      "logo",
      "favicon",
      "origin",
      "icons",
      "links",
      "footer",
      "layout",
      "paths",
      "tree",
      "locales",
      "trees",
      "translations",
    ]);
    expect(json.paths).toEqual([
      "/",
      "/adr",
      "/adr/0001-layout",
      "/ar",
      "/ar/quickstart",
      "/quickstart",
    ]);
    expect(json.locales).toEqual([
      { code: "en", label: "English", dir: "ltr", prefix: "", font: null },
      {
        code: "ar",
        label: "العربية",
        dir: "rtl",
        prefix: "ar",
        font: {
          family: "IBM Plex Sans Arabic",
          href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap",
        },
      },
    ]);
    expect(json.trees.en).toEqual(json.tree);
    expect(json.trees.ar.children[0].name).toBe("الأدلة");
    expect(json.trees.ar.children[0].children).toEqual([
      { $id: "tab.0.0", type: "separator", name: "البداية" },
      { type: "page", name: "مقدمة", url: "/ar" },
      { type: "page", name: "البدء السريع", url: "/ar/quickstart" },
      { $id: "tab.0.1", type: "separator", name: "Decisions" },
      { type: "page", name: "Decisions", url: "/adr" },
      { type: "page", name: "0001", url: "/adr/0001-layout" },
    ]);
    expect(json.translations.ar["On this page(table of contents)"]).toBe("في هذه الصفحة");
    expect(json.translations.en).toEqual({});
  });

  /** An untranslated default page is a warning, never a refusal: the site is still written. */
  it("warns, without refusing, for each default page that has no translation", () => {
    const result = site();
    expect(result.files.length).toBeGreaterThan(0);
    expect(
      result.warnings?.map((warning) => [warning.code, warning.subject, warning.severity]),
    ).toEqual([
      ["docs_locale_page_untranslated", "ar/adr/index", "warning"],
      ["docs_locale_page_untranslated", "ar/adr/0001-layout", "warning"],
    ]);
  });

  /** A translation without its default page, a page in a locale's folder, and malformed locales are refused. */
  it("refuses an orphan translation, a page in a locale's folder and malformed locales", () => {
    const refusals = (patch: Partial<DocsSiteInput["config"]>, files = FILES_EN_AR) =>
      site(patch, files).errors.map((error) => error.code);
    expect(
      refusals({}, [...FILES_EN_AR, { path: "docs/pricing.ar.mdx", content: page("الأسعار") }]),
    ).toEqual(["docs_locale_page_orphan"]);
    expect(
      refusals(
        {
          navigation: [
            {
              tab: "Guides",
              groups: [
                { group: "Start", pages: ["index", "quickstart", "ar/legacy"] },
                { group: "Decisions", pages: [{ folder: "adr" }] },
              ],
            },
          ],
        },
        [...FILES_EN_AR, { path: "docs/ar/legacy.mdx", content: page("Legacy") }],
      ),
    ).toEqual(["docs_locale_path_taken"]);
    const english = FILES_EN_AR.filter((file) => !file.path.includes(".ar."));
    expect(
      refusals({ locales: [{ code: "EN", label: "English", default: true }] }, english),
    ).toEqual(["docs_locales_invalid"]);
    expect(
      refusals({
        locales: [
          { code: "en", label: "English" },
          { code: "ar", label: "العربية" },
        ],
      }),
    ).toEqual(["docs_locales_invalid"]);
    expect(
      emitDocsSite({
        config: { ...CONFIG, locales: LOCALES },
        files: FILES,
        services: [],
      }).errors.map((error) => error.code),
    ).toContain("docs_locales_unsupported");
  });
});
