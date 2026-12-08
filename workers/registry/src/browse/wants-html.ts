/**
 * Stackra file contract:
 * Purpose: `wantsHtml`: whether a request to `/` or `/@<scope>` is a browser's, which gets the HTML pages, rather than
 *          a client's (npm, pnpm, Yarn, curl, an agent), which gets JSON as before.
 * Boundary: pure; reads the Accept header only. A browser's navigation always names `text/html`; npm's Accept values
 *           (`application/json`, `application/vnd.npm.install-v1+json`, `*\/*`) never do, so no npm request is ever
 *           answered with a page (Tanel's sandboxes and kit policies resolve packages on these hosts, STA-3774).
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 4); STA-3774.
 */

/**
 * Whether the request asks for an HTML page.
 *
 * @example
 * wantsHtml(new Request("https://npm.figentra.com/", { headers: { accept: "text/html,*\/*;q=0.8" } })); // true
 * wantsHtml(new Request("https://npm.figentra.com/", { headers: { accept: "application/json" } })); // false
 */
export const wantsHtml = (request: Request): boolean =>
  (request.headers.get("accept") ?? "").toLowerCase().includes("text/html");
