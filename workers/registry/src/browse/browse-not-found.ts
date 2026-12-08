/**
 * Stackra file contract:
 * Purpose: `browseNotFound`: the registry browser's HTML 404, for an unknown package or namespace, or one the request
 *          may not see (an `internal` scope answers exactly as an unknown one).
 * Boundary: builds a Response only; private and uncached, so a hidden name answers the same with or without a token.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-1608 spec; STA-3774.
 */
import { browsePage } from "#src/browse/browse-page";
import { escapeHtml } from "#src/browse/escape-html";
import { localePath } from "#src/browse/locale-path";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import { PRIVATE_NO_STORE } from "#src/constants/private-no-store.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/**
 * The browser's HTML 404.
 *
 * @example
 * await browseNotFound("en", "/package/@stackra/unknown", "npm.figentra.com"); // 404 text/html
 * await browseNotFound("en", "/@figentra", "npm.figentra.com", { what: "scope" }); // "Namespace not found"
 */
export async function browseNotFound(
  locale: BrowseLocale,
  path: string,
  host: string,
  options: { readonly what?: "package" | "scope"; readonly home?: string } = {},
): Promise<Response> {
  const text = BROWSE_MESSAGES[locale];
  const scope = options.what === "scope";
  const title = scope ? text.scopeNotFound : text.notFound;
  const home = options.home ?? localePath(locale, "/");
  return browsePage({
    locale,
    title: `${title} · ${text.title}`,
    body: `<h1 tabindex="-1">${escapeHtml(title)}</h1>
<p class="lead">${escapeHtml(scope ? text.scopeNotFoundBody : text.notFoundBody)}</p>
<p><a href="${escapeHtml(home)}">${escapeHtml(text.allNamespaces)}</a></p>`,
    query: "",
    path,
    status: 404,
    headers: { "cache-control": PRIVATE_NO_STORE, vary: "authorization" },
    host,
    home,
  });
}
