/**
 * Stackra file contract:
 * Purpose: `REACT_ROUTER_CONFIG_TEMPLATE`, the `react-router.config.ts` of a generated Fumadocs site: no server
 *          (`ssr: false`), every page path from `app/site.json` prerendered with the 404 page and the static search
 *          index, and the prerendered `404/index.html` moved to `404.html`, the page a Worker's `404-page` handling
 *          serves. The build then fails when a listed page prerendered as the bare shell (no `<title>`): no route
 *          matched it, and the site would ship a blank page; or when a title repeats a part (the home page's own
 *          words followed by the same site name); or when any built file is 25 MiB or more, which a Worker cannot
 *          serve, so the deploy would fail with "Asset too large" (STA-3773). It deletes `api/search.data`, the copy
 *          of the search index React Router prerenders for a fetcher, which the search dialog never reads, and logs
 *          the index's size so its margin under the limit shows in every build. Every page must ship its share head
 *          (STA-3788): the build fails when a prerendered page lacks its canonical link, its description or its
 *          og:image, or when the og:image's card file is missing from the build; it logs the cards' count and size.
 * Boundary: a constant; the emitted config reads `app/site.json`, moves one file, deletes one and reads the prerendered
 *           pages and file sizes in its build folder.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (decisions 1 and 9: prerendered static files on a Worker); ADR 0284; STA-2026; the blank root page found in Geo's docs (2026-11-08); STA-3788.
 */

/** The emitted `react-router.config.ts`. */
export const REACT_ROUTER_CONFIG_TEMPLATE = `import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { join, sep } from "node:path";

import type { Config } from "@react-router/dev/config";

const site = JSON.parse(readFileSync(new URL("./app/site.json", import.meta.url), "utf8")) as {
  readonly paths: readonly string[];
};

/** A Worker serves static files under 25 MiB; a file that size or bigger fails the deploy ("Asset too large"). */
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

/** \`bytes\` in MiB, one decimal. */
const mib = (bytes: number): string => (bytes / 1048576).toFixed(1) + " MiB";

/** The attributes of each \`<tag …>\` in \`html\`, by name, whatever order React wrote them in. */
const tagsOf = (html: string, tag: string): Record<string, string>[] =>
  [...html.matchAll(new RegExp("<" + tag + "\\\\b([^>]*)>", "g"))].map((match) =>
    Object.fromEntries([...(match[1] ?? "").matchAll(/([\\w:-]+)="([^"]*)"/g)].map((pair) => [pair[1], pair[2]])),
  );

export default {
  appDirectory: "app",
  ssr: false,
  prerender: [...site.paths, "/404", "/api/search"],
  buildEnd({ reactRouterConfig }) {
    const client = join(reactRouterConfig.buildDirectory, "client");
    renameSync(join(client, "404", "index.html"), join(client, "404.html"));
    // React Router also prerenders the search route as api/search.data, a copy of the index for a fetcher; the search
    // dialog fetches /api/search only, so the copy is not uploaded.
    rmSync(join(client, "api", "search.data"), { force: true });
    // A Worker serves no file of 25 MiB or more: fail here, in the build, rather than at deploy (STA-3773).
    const files = readdirSync(client, { recursive: true, encoding: "utf8" }).flatMap((path) => {
      const stat = statSync(join(client, path));
      return stat.isFile() ? [{ path, bytes: stat.size }] : [];
    });
    const tooLarge = files.filter(({ bytes }) => bytes >= MAX_ASSET_BYTES);
    if (tooLarge.length > 0)
      throw new Error(
        "files of 25 MiB or more, which a Worker cannot serve: " +
          tooLarge.map(({ path, bytes }) => path + " (" + mib(bytes) + ")").join(", ") +
          "; for api/search, lower MAX_CONTENTS or MAX_CONTENT_CHARS in app/routes/search.ts",
      );
    const index = files.find(({ path }) => path === join("api", "search"));
    console.log("search index /api/search: " + mib(index?.bytes ?? 0) + " of the 25 MiB a Worker serves");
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
    // Every page ships its share head (STA-3788): a canonical link, a description and an og:image whose card is in
    // the build. A page without one would share as a bare link and could be indexed under the wrong URL.
    const lacking = site.paths.flatMap((path) => {
      const html = readFileSync(join(client, path, "index.html"), "utf8");
      const metas = tagsOf(html, "meta");
      const lacks: string[] = [];
      if (!tagsOf(html, "link").some((link) => link.rel === "canonical" && (link.href ?? "") !== ""))
        lacks.push("canonical");
      if (!metas.some((meta) => meta.name === "description" && (meta.content ?? "") !== ""))
        lacks.push("description");
      const image = metas.find((meta) => meta.property === "og:image")?.content;
      if (image === undefined || image === "") lacks.push("og:image");
      else if (!existsSync(join(client, decodeURI(new URL(image, "https://site.invalid").pathname))))
        lacks.push("og:image file " + image);
      return lacks.length === 0 ? [] : [path + " (" + lacks.join(", ") + ")"];
    });
    if (lacking.length > 0) throw new Error("pages without their share head: " + lacking.join(", "));
    const cards = files.filter(({ path }) => path.startsWith("og" + sep) && path.endsWith(".png"));
    console.log(
      "share cards: " + cards.length + ", " + mib(cards.reduce((sum, { bytes }) => sum + bytes, 0)) + " in all",
    );
  },
} satisfies Config;
`;
