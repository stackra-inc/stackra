/**
 * Stackra file contract:
 * Purpose: tests of `audienceFindings` (launch checklist A29): the rules on small inputs, then the real site: no
 *          maintainers' page from `docs/internal` is published, each keeps a redirect from its old path, no published
 *          page links one of those paths, no published page outside the ADRs names a private code name, the customer
 *          tab leads with the create path, and the navbar carries the status and support hosts.
 * Boundary: test only; reads `src/docs`, `docs/internal` (at the repository root) and the site's DocsConfig.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0514; launch checklist items A28, A29 and A31.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { StackraDocsConfig } from "../../../src/config/docs.config";
import { audienceFindings } from "#scripts/audience/audience-findings";

/** The docs member's folder. */
const MEMBER = join(dirname(fileURLToPath(import.meta.url)), "../../..");

/** The pages folder of the site. */
const PAGES = join(MEMBER, "src/docs");

/** The maintainers' pages, outside the site. */
const INTERNAL = join(MEMBER, "../../docs/internal");

/** Every `.md` and `.mdx` file under `root`, by its path relative to `root`. */
function pagesUnder(root: string): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.mdx?$/.test(path) && statSync(join(root, path)).isFile())
    .map((path) => relative(root, join(root, path)).replaceAll("\\", "/"))
    .filter((path) => path !== "README.md");
}

describe("audienceFindings", () => {
  it("refuses a maintainers' page published again and one without its redirect", () => {
    expect(
      audienceFindings({
        published: { "runbooks/ci.mdx": "# CI" },
        internal: ["runbooks/ci.mdx"],
        redirects: [],
      }),
    ).toEqual([
      "docs/internal/runbooks/ci.mdx has no redirect from /runbooks/ci in src/config/docs.config.ts",
      "src/docs/runbooks/ci.mdx is a maintainers' page: it lives in docs/internal/runbooks/ci.mdx only",
    ]);
  });

  it("refuses a published link to an old internal path, the folder path of an index page included", () => {
    const findings = audienceFindings({
      published: {
        "index.mdx": 'See [CI](/runbooks/ci#gate) and <Card href="/agents">agents</Card>.',
        "runway.ar.mdx": "[دليل](/ar/runbooks/ci)",
      },
      internal: ["runbooks/ci.mdx", "agents/index.mdx"],
      redirects: [
        { from: "/runbooks/ci", to: "https://example.test/ci" },
        { from: "/agents/index", to: "https://example.test/agents" },
      ],
    });
    expect(findings).toHaveLength(3);
    expect(findings.every((line) => line.includes("a maintainers' page outside the site"))).toBe(
      true,
    );
  });

  it("accepts a GitHub link to an internal page and a link to a published page", () => {
    expect(
      audienceFindings({
        published: {
          "development.mdx":
            "[CI](https://github.com/stackra-inc/stackra/blob/main/docs/internal/runbooks/ci.mdx), [Runway](/runway)",
        },
        internal: ["runbooks/ci.mdx"],
        redirects: [{ from: "/runbooks/ci", to: "https://example.test/ci" }],
      }),
    ).toEqual([]);
  });

  it("refuses a private code name outside the ADRs and leaves the ADRs to the content guard", () => {
    // Built from fragments so this public test file does not spell the code name itself.
    const privateName = `f${"flow"}`;
    expect(
      audienceFindings({
        published: {
          "guides/x.mdx": `Run ${privateName} first.`,
          "adr/0001-x.mdx": `Retired ${privateName}.`,
        },
        internal: [],
        redirects: [],
      }),
    ).toEqual(["guides/x.mdx names a private code name; published pages use public names only"]);
  });
});

describe("the docs site's audience", () => {
  const config = new StackraDocsConfig();
  const internal = pagesUnder(INTERNAL);
  const published = Object.fromEntries(
    pagesUnder(PAGES).map((path) => [path, readFileSync(join(PAGES, path), "utf8")]),
  );

  it("keeps the maintainers' pages in docs/internal, redirected and unlinked", () => {
    expect(internal.length).toBeGreaterThan(0);
    expect(audienceFindings({ published, internal, redirects: config.redirects })).toEqual([]);
  });

  it("leaves the roadmap, the operations runbooks and the agent setup out of the navigation", () => {
    const listed = JSON.stringify(config.navigation);
    for (const page of internal.map((path) => path.replace(/\.mdx?$/, "")))
      expect(listed, page).not.toContain(`"${page}"`);
    expect(listed).not.toContain('"tab":"Agents"');
  });

  it("leads the customer tab with the create path and lists the disclosure policy", () => {
    const customers = config.navigation.find((tab) => tab.tab === "For customers");
    const pages = customers?.groups.flatMap((group) => group.pages) ?? [];
    expect(pages[0]).toBe("customers/create");
    expect(pages).toEqual(expect.arrayContaining(["customers/install", "customers/disclosure"]));
  });

  it("links the status and support hosts from the navbar", () => {
    expect(config.navbar.links).toEqual([
      { label: "Status", href: "https://status.figentra.com" },
      { label: "Support", href: "https://support.figentra.com" },
    ]);
    expect(config.navbar.primary.href).toBe("/customers/create");
  });
});
