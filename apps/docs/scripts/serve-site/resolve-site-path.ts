/**
 * Stackra file contract:
 * Purpose: `resolveSitePath`, the path rules the local docs server (`serve-site.ts`) applies to the prerendered site
 *          in `.stackra/site/build/client`, matched to the `stackra-docs` Worker's assets layer (`wrangler.jsonc`):
 *          `html_handling: "drop-trailing-slash"` (`/adr/x` serves `adr/x/index.html` or `adr/x.html` with no redirect,
 *          `/adr/x/` redirects to `/adr/x`) and `not_found_handling: "404-page"` (an unknown path answers 404 with
 *          `404.html`). The accessibility suite (`e2e/__tests__/a11y.e2e.test.ts`) reads the site through it, so what
 *          axe checks is what docs.stackra.figentra.com serves.
 * Boundary: pure: it asks `exists` about relative file paths and touches no file system or socket itself. A path that
 *           climbs out of the site (`..`), holds a NUL or does not decode is answered as not found, never as a file.
 * Runtime: node
 * Governing contract: ADR 0514 (the docs Worker and its asset handling); STA-3392 (launch E3, the docs axe check).
 */
import type { SiteAnswer } from "#scripts/serve-site/site-answer.type";

/** The page the assets layer answers an unknown path with. */
const NOT_FOUND_PAGE = "404.html";

/**
 * The answer for `pathname` (and its `search`), given which site files exist.
 *
 * @param pathname - the request's path, still percent-encoded (`/adr/0001-monorepo-layout`).
 * @param search - the request's query with its `?`, or `""`; kept on a redirect.
 * @param exists - whether a regular file exists at a path relative to the site folder.
 * @returns the file to serve with its status, or the redirect to send.
 * @example
 * resolveSitePath("/adr/0001-x/", "", exists); // { kind: "redirect", location: "/adr/0001-x" }
 * resolveSitePath("/adr/0001-x", "", exists); // { kind: "file", file: "adr/0001-x/index.html", status: 200 }
 */
export function resolveSitePath(
  pathname: string,
  search: string,
  exists: (file: string) => boolean,
): SiteAnswer {
  const notFound: SiteAnswer = { kind: "file", file: NOT_FOUND_PAGE, status: 404 };
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // A malformed escape (`/%E0%A4%A`) names no file.
    return notFound;
  }
  const segments = decoded.split("/").filter((segment) => segment !== "");
  // Never leave the site folder, and never hand a NUL byte to the file system.
  if (segments.some((segment) => segment === ".." || segment === ".") || decoded.includes("\0"))
    return notFound;
  const relative = segments.join("/");
  if (relative === "")
    return exists("index.html") ? { kind: "file", file: "index.html", status: 200 } : notFound;
  // drop-trailing-slash: `/x/` is never served as is; it redirects to `/x`, which then resolves below.
  if (pathname.endsWith("/")) return { kind: "redirect", location: `/${relative}${search}` };
  for (const file of [relative, `${relative}/index.html`, `${relative}.html`])
    if (exists(file)) return { kind: "file", file, status: 200 };
  return notFound;
}
