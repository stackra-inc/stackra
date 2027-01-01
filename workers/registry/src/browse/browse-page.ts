/**
 * Stackra file contract:
 * Purpose: `browsePage`: one HTML page of the registry browser (the Figentra Registry home, a namespace, a package,
 *          their 404) in the registry's shell: the progress bar, the Figentra wordmark, the search box, the language
 *          switch, the namespace's docs link, the content and the footer, in English (`ltr`) or Arabic (`rtl`).
 * Boundary: builds a Response only. The page is self-contained: inline CSS, SVG and script, no external request; its
 *           CSP allows only that style, that script (by hash), same-origin images (the cards' declared covers,
 *           STA-3826) and the inline favicon (`img-src 'self' data:`, STA-3788), same-origin fetches and a GET form
 *           back to this host. The head's share and search tags are `pageMeta`'s (STA-3788). Callers escape what they
 *           pass as HTML.
 * Runtime: worker
 * Governing contract: ADR 0453; ADR 0297 (decision 4: no Vary, the URL selects the locale); the stackra theme;
 *                     STA-3774 (the Figentra Registry: the company's wordmark, each namespace's own docs link);
 *                     STA-3788 (the share and search head).
 */
import { escapeHtml } from "#src/browse/escape-html";
import { localePath } from "#src/browse/locale-path";
import { pageMeta } from "#src/browse/page-meta";
import { toBase64 } from "#src/bytes/to-base64";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import { BROWSE_SCRIPT } from "#src/constants/browse-script.constant";
import { BROWSE_STYLE } from "#src/constants/browse-style.constant";
import { FIGENTRA_WORDMARK_SVG } from "#src/constants/figentra-wordmark-svg.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/** The script's CSP hash, computed once per isolate. */
let scriptHash: Promise<string> | null = null;

const hashScript = async (): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(BROWSE_SCRIPT));
  return `'sha256-${toBase64(new Uint8Array(digest))}'`;
};

/** What a page shows. */
interface BrowsePageInput {
  readonly locale: BrowseLocale;
  /** Plain text; escaped here. */
  readonly title: string;
  /** One sentence for search and link previews; the registry tagline when unset (STA-3788). */
  readonly description?: string | null;
  /** HTML the caller built from escaped values. */
  readonly body: string;
  /** The search box's current text. */
  readonly query: string;
  /** This page's path without a locale prefix, for the language switch. */
  readonly path: string;
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  /** The registry's public host, shown in the footer (REGISTRY_HOST). */
  readonly host: string;
  /** The all-namespaces home's link (`homeHrefOf`); this host's `/` in the locale when unset. */
  readonly home?: string;
  /** Where the search box sends `?q=`: the home (every namespace) when unset, a namespace page to search only it. */
  readonly searchAction?: string;
  /** The search box's label and placeholder; "Search every namespace" when unset. */
  readonly searchLabel?: string;
  /** Hidden fields the search keeps (a namespace page's `kind` filter), by name. */
  readonly searchHidden?: Readonly<Record<string, string>>;
  /** The documentation link of the namespace the page belongs to (its display configuration), or none. */
  readonly docsUrl?: string | null;
}

/**
 * One page of the registry browser.
 *
 * @example
 * await browsePage({ locale: "en", title: "Figentra Registry", body: "<h1>…</h1>", query: "", path: "/", status: 200, headers: {}, host: "npm.figentra.com" });
 */
export async function browsePage(input: BrowsePageInput): Promise<Response> {
  const { locale } = input;
  const text = BROWSE_MESSAGES[locale];
  const other: BrowseLocale = locale === "en" ? "ar" : "en";
  const home = input.home ?? localePath(locale, "/");
  const action = input.searchAction ?? home;
  const searchLabel = input.searchLabel ?? text.search;
  const hidden = Object.entries(input.searchHidden ?? {})
    .map(
      ([name, value]) =>
        `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`,
    )
    .join("");
  const docs =
    input.docsUrl === undefined || input.docsUrl === null
      ? ""
      : `<a href="${escapeHtml(input.docsUrl)}">${escapeHtml(text.docs)}</a>`;
  const hash = await (scriptHash ??= hashScript());
  const page = `<!doctype html>
<html lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="view-transition" content="same-origin">
${pageMeta({ locale, title: input.title, description: input.description, path: input.path, host: input.host, status: input.status })}
<style>${BROWSE_STYLE}</style>
<script>${BROWSE_SCRIPT}</script>
</head>
<body>
<div id="progress" class="progress" role="presentation"></div>
<a class="skip" href="#main">${escapeHtml(text.skip)}</a>
<header>
<a class="brand" href="${escapeHtml(home)}" aria-label="${escapeHtml(text.title)}">${FIGENTRA_WORDMARK_SVG}<span>registry</span></a>
<form action="${escapeHtml(action)}" method="get" role="search">
<input type="search" name="q" value="${escapeHtml(input.query)}" placeholder="${escapeHtml(searchLabel)}" aria-label="${escapeHtml(searchLabel)}" autocomplete="off" spellcheck="false">${hidden}
</form>
<nav>
<a href="${escapeHtml(localePath(other, input.path))}" hreflang="${other}" lang="${other}">${escapeHtml(text.switchLanguage)}</a>
${docs}
</nav>
</header>
<main id="main">
${input.body}
</main>
<footer><div><span>© Figentra Technologies L.L.C.</span><span dir="ltr">${escapeHtml(input.host)}</span></div></footer>
</body>
</html>
`;
  return new Response(page, {
    status: input.status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src ${hash}; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      ...input.headers,
    },
  });
}
