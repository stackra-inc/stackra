/**
 * Stackra file contract:
 * Purpose: the script of the `stackra-docs` Worker. It answers `GET /-/version` with the id of the Worker version that
 *          runs (`{ "version": "<id>" }` and the `x-stackra-version` header, from the CF_VERSION_METADATA binding), so a
 *          deploy's smoke can prove a version override reached the version under test (STA-2783, ADR 0536 gate 2). It
 *          also answers `GET /.well-known/security.txt` with the RFC 9116 contact file (`SECURITY_TXT`), and sends the
 *          legacy `/security.txt` there with a permanent redirect (launch checklist A31). Every other request is the
 *          static site, served by the assets layer before the script runs (`run_worker_first` names only these
 *          paths); one that reaches the script anyway is handed to the ASSETS binding, which applies the site's 404
 *          page and redirects.
 * Boundary: reads no secret and no request body. `/-/version` is never cached (`no-store`); security.txt is cached
 *           for a day.
 * Runtime: worker
 * Governing contract: ADR 0514 (the docs Worker); ADR 0536; RFC 9116; launch checklist item A31.
 */
import { SECURITY_TXT } from "./security-txt";

/** The bindings the script reads. */
interface DocsEnv {
  /** The static site (wrangler `assets.binding`). */
  readonly ASSETS: { readonly fetch: (request: Request) => Promise<Response> };
  /** The id of the version that runs (wrangler `version_metadata`). */
  readonly CF_VERSION_METADATA?: { readonly id: string };
}

/** The RFC 9116 location of the contact file. */
const SECURITY_TXT_PATH = "/.well-known/security.txt";

/** The paths the script answers itself; each must also be listed in wrangler `assets.run_worker_first`. */
const SCRIPT_PATHS = new Set(["/-/version", SECURITY_TXT_PATH, "/security.txt"]);

/** Refuses a method other than GET and HEAD on a script route. */
function methodNotAllowed(): Response {
  return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
}

/** The Worker entry: the version route and security.txt, else the static site. */
export default {
  async fetch(request: Request, env: DocsEnv): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    if (!SCRIPT_PATHS.has(pathname)) return env.ASSETS.fetch(request);
    if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed();
    if (pathname === "/security.txt")
      return Response.redirect(new URL(SECURITY_TXT_PATH, url.origin).href, 301);
    if (pathname === SECURITY_TXT_PATH)
      return new Response(request.method === "HEAD" ? null : SECURITY_TXT, {
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "public, max-age=86400",
        },
      });
    const version = env.CF_VERSION_METADATA?.id ?? "";
    return Response.json(
      { version },
      { headers: { "cache-control": "no-store", "x-stackra-version": version } },
    );
  },
};
