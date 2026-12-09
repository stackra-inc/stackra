/**
 * Stackra file contract:
 * Purpose: end-to-end tests of the Figentra Registry's namespaces (STA-3774 part 2) over the registry fakes: the home
 *          page (one card per public namespace from the `scopes` rows, logos, counts per kind, open or licensed,
 *          "coming soon", the Figentra wordmark, kind chips), a namespace page (branding from its display
 *          configuration, health line, `.npmrc`, kind tabs and filters, each kind's action), the host whose `/`
 *          opens `@stackra` (in place, never a redirect) and the hosts that show the home, JSON for every client that
 *          is not a browser, a namespace added by configuration alone, internal scopes never shown, and Arabic. Also
 *          Tanel's confirmed settings (migration 0020): proprietary (never "Open"), its colours, gallery link,
 *          "Workflow templates" tab and "Use in Tanel" links, the deep links of migration 0021 (a template opens the new-app
 *          page, a teammate its team page), and the migrations applied twice leaving the same row.
 * Boundary: test only; D1 is node:sqlite with the real migrations (0019 seeds the display rows, 0020 and 0021 set Tanel's),
 *           everything else in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decisions 4, 10 to 13); ADR 0527; STA-3774.
 */
import { readFileSync } from "node:fs";

import { activeLicence } from "#src/__tests__/fixtures/memory-bindings.fixture";
import {
  ALIAS_HOST,
  createTestRegistry,
  HOME_HOST,
  HOST,
  PRO_CLAIMS,
} from "#src/__tests__/fixtures/registry.fixture";

type Registry = Awaited<ReturnType<typeof createTestRegistry>>;

/** A browser's Accept header. */
const BROWSER = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

const CORE = {
  name: "@stackra/core",
  version: "0.1.0",
  license: "MIT",
  description: "Core kernel",
  stackra: { kind: "package", category: "foundation" },
};
const CONFIG = { ...CORE, name: "@stackra/config", description: "Deploy-time values" };
const AGENT = {
  name: "@stackra/agent-reviewer",
  version: "1.0.0",
  license: "MIT",
  description: "Reviews pull requests",
  stackra: { kind: "agent" },
};
const MCP = {
  name: "@stackra/mcp-docs",
  version: "1.0.0",
  license: "MIT",
  description: "Docs over MCP",
  stackra: { kind: "mcp" },
};
const PRO = {
  name: "@stackra-pro/sync",
  version: "0.1.0",
  license: "SEE LICENSE IN LICENSE",
  description: "Sync engine",
  stackra: { kind: "package", category: "data" },
};

/** One request with a browser's Accept header unless another is given. */
const get = async (
  registry: Registry,
  path: string,
  init: { host?: string; accept?: string; token?: string } = {},
): Promise<{ status: number; html: string; headers: Headers }> => {
  const response = await registry.request(path, { accept: BROWSER, ...init });
  return { status: response.status, html: await response.text(), headers: response.headers };
};

/** One item of a scope as a publish would leave it. */
interface TestItem {
  readonly name: string;
  readonly kind: string;
  readonly description: string;
  readonly license?: string;
}

/** One item written straight into D1 under an existing scope: what a publish would leave (no tarball). */
const insertItem = (registry: Registry, scope: string, item: TestItem): void => {
  const at = "2026-12-08T10:00:00.000Z";
  registry.sqlite
    .prepare(
      "INSERT INTO packages (name, scope, kind, created_at, modified_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(item.name, scope, item.kind, at, at);
  registry.sqlite
    .prepare(
      `INSERT INTO versions (name, version, kind, manifest, integrity, shasum, sha256, signatures, predicate_type, size,
         publisher_run, published_at) VALUES (?, '1.0.0', ?, ?, 'i', 's', 'h', '[]', 'p', 1, 'r', ?)`,
    )
    .run(
      item.name,
      item.kind,
      JSON.stringify({
        name: item.name,
        description: item.description,
        ...(item.license === undefined ? {} : { license: item.license }),
        stackra: { kind: item.kind },
      }),
      at,
    );
  registry.sqlite
    .prepare("INSERT INTO dist_tags (name, tag, version) VALUES (?, 'latest', '1.0.0')")
    .run(item.name);
};

/** A scope and one item of it written straight into D1: what an owner's migration and a publish would leave. */
const insertScope = (
  registry: Registry,
  scope: string,
  readRule: string,
  display: unknown,
  item?: TestItem,
): void => {
  registry.sqlite
    .prepare(
      `INSERT INTO scopes (scope, read_rule, licence_rule, commercial_licence, created_at, display)
       VALUES (?, ?, 'open-source', 'SEE LICENSE IN LICENSE', ?, ?)`,
    )
    .run(
      scope,
      readRule,
      "2026-12-08T10:00:00.000Z",
      typeof display === "string" ? display : JSON.stringify(display),
    );
  if (item !== undefined) insertItem(registry, scope, item);
};

/** Tanel's `scopes` row as a migration leaves it: the rules and the `display` JSON text. */
const readTanelRow = (registry: Registry): unknown =>
  registry.sqlite
    .prepare(
      "SELECT read_rule, licence_rule, commercial_licence, display FROM scopes WHERE scope = '@tanel'",
    )
    .get();

describe("the Figentra Registry's namespaces (STA-3774)", () => {
  let registry: Registry;

  beforeEach(async () => {
    registry = await createTestRegistry();
    for (const pkg of [CORE, CONFIG, AGENT, MCP])
      expect((await registry.publish(pkg)).status).toBe(201);
    expect(
      (
        await registry.publish(PRO, {
          files: { LICENSE: "commercial", "README.md": "# Sync" },
          repository: "stackra-inc/stackra-pro",
          claims: PRO_CLAIMS,
        })
      ).status,
    ).toBe(201);
    registry.licences.licences.set(
      "stkl_internal",
      activeLicence({ internal: true, grants: [{ scope: "@stackra-pro", names: "*" }] }),
    );
  });

  describe("home", () => {
    it("shows one card per public namespace, from the scopes rows, in configured order", async () => {
      const { status, html, headers } = await get(registry, "/");
      expect(status).toBe(200);
      expect(headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(html).toContain("<title>Figentra Registry</title>");
      expect(html).toContain('<h1 tabindex="-1">Figentra Registry</h1>');
      // The Figentra wordmark, its accent bar coloured by CSS.
      expect(html).toMatch(/<a class="brand"[^>]*><svg[^>]+aria-label="Figentra"/);
      expect(html).toContain('data-part="accent"');
      expect(html).toContain('[data-part="accent"] { fill: var(--figentra-accent); }');
      const order = ['/@stackra"', '/@stackra-pro"', '/@tanel"', '/@figentra-oss"'].map((href) =>
        html.indexOf(`<a class="name" href="${href}`),
      );
      expect(order.every((index) => index > 0)).toBe(true);
      // Ascending positions mean the cards come in configured order.
      expect(order.every((index, at) => at === 0 || index > (order[at - 1] ?? 0))).toBe(true);
      expect(html).toContain("4 namespaces · 5 items");
    });

    it("gives each card its logo, line, counts per kind, access and accent", async () => {
      const { html } = await get(registry, "/");
      // One namespace's card: the piece of the page between its card's opening tag and the next card's.
      const card = (scope: string): string =>
        html
          .split('<li class="card scope-card"')
          .find((piece) => piece.includes(`href="/${scope}"`)) ?? "";
      const stackra = card("@stackra");
      expect(stackra).toContain('data-part="beam-s"');
      expect(stackra).toContain(
        "The TypeScript framework and design system for building Figentra products.",
      );
      expect(stackra).toContain('<span class="badge">Open</span>');
      expect(stackra).toContain("4 items");
      expect(stackra).toContain('Packages <span class="count" dir="ltr">2</span>');
      expect(stackra).toContain('Agents <span class="count" dir="ltr">1</span>');
      expect(stackra).toContain('MCP servers <span class="count" dir="ltr">1</span>');
      expect(stackra).toContain('style="--scope-accent: oklch(0.546 0.03 252)"');
      const pro = card("@stackra-pro");
      expect(pro).toContain("<bdi>Stackra Pro</bdi>");
      expect(pro).toContain('<span class="badge pro">Licensed</span>');
      const tanel = card("@tanel");
      expect(tanel).toContain('aria-label="Tanel"');
      expect(tanel).toContain('fill="currentColor"');
      expect(tanel).toContain("0 items");
      expect(tanel).toContain('<span class="badge soon">Coming soon</span>');
      expect(tanel).toContain(
        "--scope-accent: #FF5F1F; --scope-ink: #070707; --scope-paper: #FAFAFA",
      );
      // Tanel is proprietary (migration 0020): anyone may install, but it never reads as open source.
      expect(tanel).toContain('<span class="badge">Proprietary</span>');
      expect(tanel).not.toContain('<span class="badge">Open</span>');
      // A public scope without display configuration still shows, under its scope name and a text logo.
      const oss = card("@figentra-oss");
      expect(oss).toContain(
        '<span class="scope-logo text" aria-hidden="true"><span>@figentra-oss</span></span>',
      );
    });

    it("never shows an internal namespace, with or without a token", async () => {
      for (const token of [undefined, "stkl_internal"]) {
        const { html } = await get(registry, "/", token === undefined ? {} : { token });
        expect(html).not.toContain('href="/@figentra"');
        expect(html).not.toContain("@stackra-pro/ui");
      }
    });

    it("filters every namespace by kind with chips, keeping the search", async () => {
      const home = await get(registry, "/");
      expect(home.html).toContain('<nav class="chips" aria-label="Kinds">');
      expect(home.html).toContain(
        '<a href="/" aria-current="page">All <span class="count" dir="ltr">5</span></a>',
      );
      expect(home.html).toContain(
        '<a href="/?kind=agent">Agents <span class="count" dir="ltr">1</span></a>',
      );
      const agents = await get(registry, "/?kind=agent");
      expect(agents.html).toContain('href="/package/@stackra/agent-reviewer"');
      expect(agents.html).not.toContain('href="/package/@stackra/core"');
      expect(agents.html).toContain('<a href="/?kind=agent" aria-current="page">');
      expect(agents.html).toContain('<input type="hidden" name="kind" value="agent">');
      const searched = await get(registry, "/?q=sync");
      expect(searched.html).toContain('<a href="/@stackra-pro">Stackra Pro</a> <span>1</span>');
      expect(searched.html).toContain('<a href="/?q=sync&amp;kind=agent">');
      const none = await get(registry, "/?kind=template");
      expect(none.html).toContain("Nothing of this kind is published here yet.");
    });
  });

  describe("namespace page", () => {
    it("shows the namespace in its own branding, with a health line and its .npmrc", async () => {
      const { status, html, headers } = await get(registry, "/@stackra");
      expect(status).toBe(200);
      expect(headers.get("cache-control")).toBe("public, max-age=60");
      expect(html).toContain("<title>Stackra · Figentra Registry</title>");
      expect(html).toContain(
        '<div class="scope-page" style="--scope-accent: oklch(0.546 0.03 252)">',
      );
      expect(html).toContain('<a href="/">Figentra Registry</a>');
      expect(html).toMatch(
        /<section class="scope-hero">\n<span class="scope-logo" aria-hidden="true"><svg[^>]+aria-label="Stackra"/,
      );
      expect(html).toContain(
        '<h1 tabindex="-1"><bdi>Stackra</bdi> <span class="scope-id" dir="ltr">@stackra</span>',
      );
      expect(html).toContain('<p class="health"><span>4 items</span><span>Updated ');
      expect(html).toContain("Every version signed, with provenance");
      expect(html).toContain('<a href="https://docs.stackra.figentra.com">Documentation</a>');
      expect(html).toContain('<a href="https://github.com/stackra-inc/stackra">GitHub</a>');
      expect(html).toContain("Owner team: <bdi>Stackra</bdi>");
      expect(html).toContain('data-copy="@stackra:registry=https://npm.figentra.com/"');
      // Searching here searches this namespace only.
      expect(html).toContain('<form action="/@stackra" method="get" role="search">');
      expect(html).toContain('placeholder="Search Stackra"');
    });

    it("tabs by kind, with each kind's action", async () => {
      const all = await get(registry, "/@stackra");
      expect(all.html).toContain('<nav class="tabs" aria-label="Kinds">');
      expect(all.html).toContain(
        '<a href="/@stackra" aria-current="page">All <span class="count" dir="ltr">4</span></a>',
      );
      expect(all.html).toContain(
        '<a href="/@stackra?kind=package">Packages <span class="count" dir="ltr">2</span></a>',
      );
      expect(all.html).toContain('data-copy="pnpm add @stackra/core"');
      expect(all.html).toContain('<button type="button" class="copy"');
      const mcp = await get(registry, "/@stackra?kind=mcp");
      expect(mcp.html).toContain('href="/package/@stackra/mcp-docs"');
      expect(mcp.html).not.toContain('href="/package/@stackra/core"');
      // An MCP server's action is its config snippet, run as the pinned package.
      expect(mcp.html).toContain("&quot;mcpServers&quot;: {");
      expect(mcp.html).toContain("&quot;docs&quot;: {");
      expect(mcp.html).toContain("&quot;@stackra/mcp-docs&quot;");
      const searched = await get(registry, "/@stackra?q=deploy");
      expect(searched.html).toContain('href="/package/@stackra/config"');
      expect(searched.html).not.toContain('href="/package/@stackra/core"');
    });

    it("shows Tanel as coming soon, ink on paper, proprietary, with its gallery and configured tabs", async () => {
      const { status, html } = await get(registry, "/@tanel");
      expect(status).toBe(200);
      expect(html).toContain('<section class="scope-hero branded">');
      expect(html).toContain(
        "--scope-accent: #FF5F1F; --scope-ink: #070707; --scope-paper: #FAFAFA",
      );
      expect(html).toContain(
        '<span class="scope-id" dir="ltr">@tanel</span> <span class="badge">Proprietary</span>',
      );
      expect(html).not.toContain('<span class="badge">Open</span>');
      expect(html).toContain('<a href="https://app.tanel.figentra.com/gallery">Gallery</a>');
      // The approved Shared-stem wordmark from 0019 is kept.
      expect(html).toMatch(
        /<span class="scope-logo" aria-hidden="true"><svg[^>]+aria-label="Tanel"/,
      );
      expect(html).toContain('<span class="badge soon">Coming soon</span>');
      expect(html).toContain("Nothing is published in this namespace yet.");
      const tabs = [
        "Packages",
        "Templates",
        "Workflow templates",
        "Teammates",
        "Skills",
        "MCP servers",
      ];
      for (const tab of tabs)
        expect(html).toContain(`>${tab} <span class="count" dir="ltr">0</span></a>`);
      // Tabs in BROWSE_KINDS order: templates, then workflow templates, then teammates.
      const at = tabs.map((tab) => html.indexOf(`>${tab} <span class="count"`));
      expect(at.every((index, position) => position === 0 || index > (at[position - 1] ?? 0))).toBe(
        true,
      );
    });

    it("links Tanel's templates, workflow templates and teammates to Tanel", async () => {
      insertItem(registry, "@tanel", {
        name: "@tanel/template-crm",
        kind: "template",
        description: "A CRM app",
      });
      insertItem(registry, "@tanel", {
        name: "@tanel/workflow-invoice-chase",
        kind: "workflow",
        description: "Chases unpaid invoices",
      });
      insertItem(registry, "@tanel", {
        name: "@tanel/agent-sara",
        kind: "agent",
        description: "A sales teammate",
      });
      const { html } = await get(registry, "/@tanel");
      expect(html).toContain(
        '<a class="use" href="https://app.tanel.figentra.com/workflows/new?template=invoice-chase">Use in Tanel</a>',
      );
      // App templates and teammates open their own Tanel pages (migration 0021), `{short}` filled.
      expect(html).toContain(
        '<a class="use" href="https://app.tanel.figentra.com/new?template=crm">Use in Tanel</a>',
      );
      expect(html).toContain(
        '<a class="use" href="https://app.tanel.figentra.com/team/sara">Use in Tanel</a>',
      );
      expect(html).not.toContain('https://app.tanel.figentra.com/gallery">Use in Tanel');
      expect(html).not.toContain("pnpm add @tanel/");
      const arabic = await get(registry, "/ar/@tanel");
      expect(arabic.html).toContain(">استخدمه في Tanel</a>");
      expect(arabic.html).toContain(">قوالب سير العمل <span");
      expect(arabic.html).toContain('<span class="badge">ملكية خاصة</span>');
    });

    it("URL-encodes the short name in Tanel's template and teammate links", async () => {
      insertItem(registry, "@tanel", {
        name: "@tanel/template-crm+pro",
        kind: "template",
        description: "A CRM app with a plus sign",
      });
      insertItem(registry, "@tanel", {
        name: "@tanel/agent-sales&care",
        kind: "agent",
        description: "A sales teammate with an ampersand",
      });
      const { html } = await get(registry, "/@tanel");
      expect(html).toContain(
        '<a class="use" href="https://app.tanel.figentra.com/new?template=crm%2Bpro">Use in Tanel</a>',
      );
      expect(html).toContain(
        '<a class="use" href="https://app.tanel.figentra.com/team/sales%26care">Use in Tanel</a>',
      );
    });

    it("shows a Tanel package as proprietary, all rights reserved, never Pro or open source", async () => {
      insertItem(registry, "@tanel", {
        name: "@tanel/cli",
        kind: "package",
        description: "The Tanel CLI",
        license: "SEE LICENSE IN LICENSE",
      });
      const { status, html } = await get(registry, "/package/@tanel/cli");
      expect(status).toBe(200);
      expect(html).toContain('<span class="badge">Proprietary</span>');
      expect(html).toContain(
        "Proprietary, all rights reserved. The terms are in the package’s LICENSE file.",
      );
      expect(html).not.toContain('<span class="badge pro">');
      expect(html).not.toContain("Stackra Pro");
      // Anyone may install: no licence token line in its .npmrc.
      expect(html).not.toContain("STACKRA_LICENCE_TOKEN");
      const arabic = await get(registry, "/ar/package/@tanel/cli");
      expect(arabic.html).toContain("ملكية خاصة، وجميع الحقوق محفوظة.");
    });

    it("leaves Tanel's row unchanged when migrations 0020 and 0021 run again", () => {
      const before = readTanelRow(registry) as { licence_rule: string; display: string };
      expect(before.licence_rule).toBe("commercial");
      const display = JSON.parse(before.display) as {
        colors: unknown;
        links: unknown;
        logo: { svg: string };
        kinds: Record<string, unknown>;
      };
      expect(display.colors).toEqual({ accent: "#FF5F1F", ink: "#070707", paper: "#FAFAFA" });
      expect(display.links).toEqual({ gallery: "https://app.tanel.figentra.com/gallery" });
      // 0021's deep links, with 0020's labels and 0019's Teammates tab label kept.
      expect(display.kinds.template).toEqual({
        use: {
          url: "https://app.tanel.figentra.com/new?template={short}",
          label: { en: "Use in Tanel", ar: "استخدمه في Tanel" },
        },
      });
      expect(display.kinds.agent).toEqual({
        label: { en: "Teammates", ar: "الزملاء" },
        use: {
          url: "https://app.tanel.figentra.com/team/{short}",
          label: { en: "Use in Tanel", ar: "استخدمه في Tanel" },
        },
      });
      expect(display.logo.svg).toContain('aria-label="Tanel"');
      expect(Object.keys(display.kinds)).toEqual([
        "package",
        "template",
        "agent",
        "skill",
        "mcp",
        "workflow",
      ]);
      // 0020 resets the two links to the gallery, so a re-run applies 0020 and then 0021, as `migrations apply` would.
      for (const file of ["0020_tanel_namespace_config.sql", "0021_tanel_deep_links.sql"])
        registry.sqlite.exec(
          readFileSync(new URL(`../../../migrations/${file}`, import.meta.url), "utf8"),
        );
      expect(readTanelRow(registry)).toEqual(before);
      // 0021 alone, run twice more, leaves the same row too.
      for (let run = 0; run < 2; run += 1)
        registry.sqlite.exec(
          readFileSync(
            new URL("../../../migrations/0021_tanel_deep_links.sql", import.meta.url),
            "utf8",
          ),
        );
      expect(readTanelRow(registry)).toEqual(before);
    });

    it("asks for the licence token in a licensed namespace's .npmrc", async () => {
      const { html } = await get(registry, "/@stackra-pro");
      expect(html).toContain("//npm.figentra.com/:_authToken=${STACKRA_LICENCE_TOKEN}");
      expect(html).toContain('<span class="badge pro">Licensed</span>');
    });

    it("answers the HTML 404 for an internal or unknown namespace, with or without a token", async () => {
      for (const path of ["/@figentra", "/@nobody", "/ar/@figentra"])
        for (const token of [undefined, "stkl_internal"]) {
          const { status, html, headers } = await get(
            registry,
            path,
            token === undefined ? {} : { token },
          );
          expect(status).toBe(404);
          expect(headers.get("content-type")).toBe("text/html; charset=utf-8");
          expect(html).toContain(
            path.startsWith("/ar") ? "النطاق غير موجود" : "Namespace not found",
          );
        }
    });

    it("serves Arabic right to left, with the namespace's Arabic line and Arabic tabs", async () => {
      const { html } = await get(registry, "/ar/@stackra");
      expect(html).toContain('<html lang="ar" dir="rtl">');
      expect(html).toContain("إطار عمل TypeScript ونظام تصميم موحّد لبناء منتجات Figentra باتّساق.");
      expect(html).toContain(
        '<a href="/ar/@stackra" aria-current="page">الكل <span class="count" dir="ltr">4</span></a>',
      );
      expect(html).toContain(">الحزم <span");
      expect(html).toContain(">الوكلاء <span");
      expect(html).toContain('placeholder="ابحث في Stackra"');
      expect(html).toContain('<a href="/@stackra" hreflang="en"');
      const tanel = await get(registry, "/ar/@tanel");
      expect(tanel.html).toContain(">الزملاء <span");
      expect(tanel.html).toContain("قريبًا");
    });
  });

  describe("hosts", () => {
    it("opens @stackra in place on npm.stackra.figentra.com's /, never a redirect", async () => {
      const { status, html, headers } = await get(registry, "/", { host: ALIAS_HOST });
      expect(status).toBe(200);
      expect(headers.get("location")).toBeNull();
      expect(html).toContain('<h1 tabindex="-1"><bdi>Stackra</bdi>');
      expect(html).toContain('data-copy="@stackra:registry=https://npm.stackra.figentra.com/"');
      // The all-namespaces home is the main host's; the search and the tabs stay on this host's `/`.
      expect(html).toContain(`<a href="https://${HOST}/">Figentra Registry</a>`);
      expect(html).toContain('<form action="/" method="get" role="search">');
      expect(html).toContain('<a href="/?kind=agent">');
      const arabic = await get(registry, "/ar/", { host: ALIAS_HOST });
      expect(arabic.html).toContain('<html lang="ar" dir="rtl">');
      expect(arabic.html).toContain(`<a href="https://${HOST}/ar/">سجل Figentra</a>`);
      // Its /@scope pages still work there.
      expect((await get(registry, "/@stackra-pro", { host: ALIAS_HOST })).status).toBe(200);
    });

    it.each([HOST, HOME_HOST])("shows the all-namespaces home on %s", async (host) => {
      const { html } = await get(registry, "/", { host });
      expect(html).toContain('<h1 tabindex="-1">Figentra Registry</h1>');
      expect(html).toContain('<a class="name" href="/@stackra">');
    });

    it.each([HOST, ALIAS_HOST, HOME_HOST])(
      "keeps installs working on %s, whatever the Accept",
      async (host) => {
        for (const accept of [BROWSER, "application/json", "application/vnd.npm.install-v1+json"]) {
          const packument = await registry.request("/@stackra%2fcore", { host, accept });
          expect(packument.status).toBe(200);
          // npm's own media types, never a page.
          expect(packument.headers.get("content-type")).toMatch(
            /^application\/(json|vnd\.npm\.install-v1\+json)$/,
          );
          const body = (await packument.json()) as {
            versions: Record<string, { dist: { tarball: string } }>;
          };
          expect(body.versions["0.1.0"]?.dist.tarball).toBe(
            `https://${host}/@stackra/core/-/core-0.1.0.tgz`,
          );
        }
        const tarball = await registry.request("/@stackra/core/-/core-0.1.0.tgz", {
          host,
          accept: BROWSER,
        });
        expect(tarball.status).toBe(200);
        expect(tarball.headers.get("location")).toBeNull();
        expect((await registry.request("/@stackra-pro/sync", { host })).status).toBe(401);
        expect(
          (await registry.request("/@stackra-pro/sync", { host, token: "stkl_internal" })).status,
        ).toBe(200);
      },
    );
  });

  describe("clients that are not browsers", () => {
    it.each(["application/json", "application/vnd.npm.install-v1+json", "*/*"])(
      "get the namespaces as JSON on / with Accept %s",
      async (accept) => {
        for (const host of [HOST, ALIAS_HOST]) {
          const response = await registry.request("/", { host, accept });
          expect(response.status).toBe(200);
          expect(response.headers.get("content-type")).toBe("application/json");
          expect(response.headers.get("vary")).toBe("accept");
          const body = (await response.json()) as {
            name: string;
            namespaces: {
              scope: string;
              access: string;
              licence: string;
              items: number;
              kinds: Record<string, number>;
            }[];
          };
          expect(body.name).toBe("Figentra Registry");
          expect(body.namespaces.map((namespace) => namespace.scope)).toEqual([
            "@stackra",
            "@stackra-pro",
            "@tanel",
            "@figentra-oss",
          ]);
          expect(body.namespaces[0]).toEqual(
            expect.objectContaining({
              access: "open",
              licence: "open-source",
              items: 4,
              kinds: { agent: 1, mcp: 1, package: 2 },
            }),
          );
          // Tanel: anyone may install, and its licence rule says it is not open source.
          expect(body.namespaces[2]).toEqual(
            expect.objectContaining({ scope: "@tanel", access: "open", licence: "commercial" }),
          );
        }
      },
    );

    it("get npm's JSON 404 on a bare /@scope", async () => {
      for (const accept of ["application/json", "application/vnd.npm.install-v1+json", "*/*"]) {
        const response = await registry.request("/@stackra", { accept });
        expect(response.status).toBe(404);
        expect(response.headers.get("content-type")).toBe("application/json");
        expect(await response.json()).toEqual({ error: "not_found" });
      }
    });
  });

  describe("a namespace added by configuration alone", () => {
    const ACME = {
      title: { en: "Acme", ar: "أكمي" },
      description: "Acme's agents",
      logo: {
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" data-acme="1"><path d="M0 0h10v10z" fill="currentColor"/></svg>',
      },
      colors: { accent: "#123456", paper: "red" },
      links: { docs: "https://acme.example/docs", github: "http://insecure.example" },
      kinds: {
        agent: {
          use: {
            url: "https://acme.example/use?item={name}",
            label: { en: "Use in Acme", ar: "استخدم في أكمي" },
          },
        },
      },
      order: 5,
    };

    it("lists it first by order, with its logo, page, tabs and use link, and no code change", async () => {
      insertScope(registry, "@acme", "open", ACME, {
        name: "@acme/agent-helper",
        kind: "agent",
        description: "Helps",
      });
      const home = await get(registry, "/");
      expect(home.html.indexOf('href="/@acme"')).toBeLessThan(
        home.html.indexOf('href="/@stackra"'),
      );
      expect(home.html).toContain('data-acme="1"');
      const page = await get(registry, "/@acme");
      expect(page.status).toBe(200);
      expect(page.html).toContain('<div class="scope-page" style="--scope-accent: #123456">');
      expect(page.html).toContain('<a href="https://acme.example/docs">Documentation</a>');
      // Unchecked values never reach the page: an http link, a colour that is not #hex or oklch().
      expect(page.html).not.toContain("insecure.example");
      expect(page.html).not.toContain("--scope-paper: red");
      expect(page.html).toContain(
        '<a class="use" href="https://acme.example/use?item=%40acme%2Fagent-helper">Use in Acme</a>',
      );
      expect((await get(registry, "/ar/@acme")).html).toContain("استخدم في أكمي");
    });

    it("falls back to a text logo for unsafe SVG, and to the scope name for unreadable JSON", async () => {
      insertScope(registry, "@bad", "open", {
        title: "Bad",
        logo: { svg: '<svg><image href="https://evil.example/x.png"/></svg>', text: "BAD" },
      });
      insertScope(registry, "@worse", "open", {
        logo: { svg: '<svg onload="alert(1)"></svg>' },
      });
      insertScope(registry, "@broken", "licensed", "{not json");
      const { status, html } = await get(registry, "/");
      expect(status).toBe(200);
      expect(html).not.toContain("evil.example");
      expect(html).not.toContain("onload");
      expect(html).toContain(
        '<span class="scope-logo text" aria-hidden="true"><span>BAD</span></span>',
      );
      expect(html).toContain("<bdi>@broken</bdi>");
      expect((await get(registry, "/@broken")).status).toBe(200);
    });

    it("never shows an internal scope, whatever its display says", async () => {
      insertScope(registry, "@secret", "internal", { title: "Secret", hosts: [HOME_HOST] });
      const home = await get(registry, "/", { host: HOME_HOST });
      expect(home.html).toContain('<h1 tabindex="-1">Figentra Registry</h1>');
      expect(home.html).not.toContain("Secret");
      expect((await get(registry, "/@secret")).status).toBe(404);
    });

    it("opens a namespace on a host's / only when the Worker serves that host", async () => {
      insertScope(registry, "@acme", "open", { ...ACME, hosts: ["acme.example", HOME_HOST] });
      // registry.figentra.com is served, so its `/` now opens @acme; acme.example is not, so it changes nothing.
      expect((await get(registry, "/", { host: HOME_HOST })).html).toContain(
        '<bdi>Acme</bdi> <span class="scope-id"',
      );
      expect((await get(registry, "/", { host: "acme.example" })).html).toContain(
        '<h1 tabindex="-1">Figentra Registry</h1>',
      );
    });
  });
});
