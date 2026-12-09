/**
 * Stackra file contract:
 * Purpose: unit tests of the build check in `REACT_ROUTER_CONFIG_TEMPLATE` (STA-3788), run as the config a generated
 *          site ships against a fake build folder: a build whose pages all carry a canonical link, a description and an
 *          og:image whose card file exists passes and logs the cards' count; a page without its canonical link, its
 *          description or its og:image, or whose card file is missing, fails the build and is named; `/api/search`
 *          stays under the Worker's file-size guard (its `.data` copy is deleted).
 * Boundary: test only; writes a temporary folder, transpiles the template with TypeScript and imports it from there
 *           (it reads `./app/site.json` beside itself).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0514 (decision 9); STA-3773; STA-3788.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { afterEach, describe, expect, it } from "@stackra/testing";
import ts from "typescript6";
import { vi } from "vitest";

import { REACT_ROUTER_CONFIG_TEMPLATE } from "#core/templates/docs-site/react-router-config.template";

/** The folders this run made, removed after each test. */
const made: string[] = [];

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A page's prerendered HTML with the given head. */
const html = (head: string): string =>
  `<!DOCTYPE html><html><head>${head}</head><body></body></html>`;

/** A complete share head for `path`. */
const fullHead = (path: string): string =>
  `<title>${path === "/" ? "Home" : "Install · Handbook"}</title>` +
  `<meta name="description" content="About it."/>` +
  `<link rel="canonical" href="https://docs.acme.test${path}"/>` +
  `<meta property="og:image" content="https://docs.acme.test/og/${path === "/" ? "index" : path.slice(1)}.png"/>`;

/** Writes a site with `pages` (path to head) and `cards`, and returns its config's `buildEnd`. */
async function site(
  pages: Readonly<Record<string, string>>,
  cards: readonly string[],
): Promise<{ buildEnd: (args: unknown) => void; client: string }> {
  const root = mkdtempSync(join(tmpdir(), "docs-site-"));
  made.push(root);
  mkdirSync(join(root, "app"), { recursive: true });
  writeFileSync(join(root, "app", "site.json"), JSON.stringify({ paths: Object.keys(pages) }));
  const client = join(root, "build", "client");
  for (const [path, head] of Object.entries(pages)) {
    mkdirSync(join(client, path), { recursive: true });
    writeFileSync(join(client, path, "index.html"), html(head));
  }
  mkdirSync(join(client, "404"), { recursive: true });
  writeFileSync(join(client, "404", "index.html"), html("<title>Not found</title>"));
  mkdirSync(join(client, "api"), { recursive: true });
  writeFileSync(join(client, "api", "search"), "{}");
  writeFileSync(join(client, "api", "search.data"), "{}");
  for (const card of cards) {
    mkdirSync(join(client, "og", card, ".."), { recursive: true });
    writeFileSync(join(client, "og", card), "png");
  }
  const js = ts.transpileModule(REACT_ROUTER_CONFIG_TEMPLATE, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  writeFileSync(join(root, "react-router.config.mjs"), js);
  const config = (await import(pathToFileURL(join(root, "react-router.config.mjs")).href)) as {
    default: { buildEnd: (args: unknown) => void };
  };
  return { buildEnd: config.default.buildEnd, client };
}

/** The arguments React Router hands buildEnd. */
const args = (client: string) => ({ reactRouterConfig: { buildDirectory: join(client, "..") } });

describe("REACT_ROUTER_CONFIG_TEMPLATE build check", () => {
  it("passes a build whose pages all carry their share head, and logs the cards", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { buildEnd, client } = await site(
      { "/": fullHead("/"), "/install": fullHead("/install") },
      ["index.png", "install.png"],
    );
    expect(() => buildEnd(args(client))).not.toThrow();
    expect(existsSync(join(client, "404.html"))).toBe(true);
    expect(existsSync(join(client, "api", "search.data"))).toBe(false);
    expect(log.mock.calls.map((call) => String(call[0]))).toContain(
      "share cards: 2, 0.0 MiB in all",
    );
    log.mockRestore();
  });

  it("fails on a page without its canonical link, description or og:image, naming it", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const bare = "<title>Install · Handbook</title>";
    const { buildEnd, client } = await site({ "/": fullHead("/"), "/install": bare }, [
      "index.png",
    ]);
    expect(() => buildEnd(args(client))).toThrow(
      "pages without their share head: /install (canonical, description, og:image)",
    );
    log.mockRestore();
  });

  it("fails on a page whose card file is missing from the build", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { buildEnd, client } = await site({ "/install": fullHead("/install") }, []);
    expect(() => buildEnd(args(client))).toThrow(
      "/install (og:image file https://docs.acme.test/og/install.png)",
    );
    log.mockRestore();
  });
});
