/**
 * Stackra file contract:
 * Purpose: `REACT_ROUTER_CONFIG_TEMPLATE`, the `react-router.config.ts` of a generated Fumadocs site: no server
 *          (`ssr: false`), every page path from `app/site.json` prerendered with the 404 page and the static search
 *          index, and the prerendered `404/index.html` moved to `404.html`, the page a Worker's `404-page` handling
 *          serves. The build then fails when a listed page prerendered as the bare shell (no `<title>`): no route
 *          matched it, and the site would ship a blank page; or when a title repeats a part (the home page's own
 *          words followed by the same site name); or when the search index file is over the 25 MiB a Worker serves
 *          (STA-3773).
 * Boundary: a constant; the emitted config reads `app/site.json`, moves one file and reads the prerendered pages in its
 *           build folder.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (decisions 1 and 9: prerendered static files on a Worker); ADR 0284; STA-2026; the blank root page found in Geo's docs (2026-11-08).
 */

/** The emitted `react-router.config.ts`. */
export const REACT_ROUTER_CONFIG_TEMPLATE = `import { readFileSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";

import type { Config } from "@react-router/dev/config";

const site = JSON.parse(readFileSync(new URL("./app/site.json", import.meta.url), "utf8")) as {
  readonly paths: readonly string[];
};

/** Cloudflare Workers serves a static file of at most 25 MiB; a bigger one fails the deploy ("Asset too large"). */
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

export default {
  appDirectory: "app",
  ssr: false,
  prerender: [...site.paths, "/404", "/api/search"],
  buildEnd({ reactRouterConfig }) {
    const client = join(reactRouterConfig.buildDirectory, "client");
    renameSync(join(client, "404", "index.html"), join(client, "404.html"));
    // The search index is one file; fail here, in the build, rather than at deploy (STA-3773).
    const searchBytes = statSync(join(client, "api", "search")).size;
    if (searchBytes > MAX_ASSET_BYTES)
      throw new Error(
        "the search index (/api/search) is " + (searchBytes / 1048576).toFixed(1) +
          " MiB, over the 25 MiB a Worker serves: lower MAX_CONTENT_CHARS or MAX_CONTENTS in app/routes/search.ts",
      );
    // Every page renders its <title>; a page without one is the bare shell, so no route matched it.
    const titles = site.paths.map((path) => ({
      path,
      title: /<title>([^<]*)<[/]title>/.exec(readFileSync(join(client, path, "index.html"), "utf8"))?.[1],
    }));
    const blank = titles.filter(({ title }) => title === undefined).map(({ path }) => path);
    if (blank.length > 0)
      throw new Error("prerendered as the bare shell, with no route for them: " + blank.join(", "));
    // A title names each part once: "Figentra Geo · Figentra Geo" is a page title that repeats the site name.
    const repeated = titles.filter(({ title = "" }) => {
      const parts = title.split(" · ");
      return new Set(parts).size !== parts.length;
    });
    if (repeated.length > 0)
      throw new Error(
        "titles repeat a part: " + repeated.map(({ path, title }) => path + " (" + title + ")").join(", "),
      );
  },
} satisfies Config;
`;
