/**
 * Stackra file contract:
 * Purpose: `I18N_ROOT_TEMPLATE`, the `app/root.tsx` of a generated multi-language Fumadocs site: the document shell
 *          with the page's `lang` and `dir`, the locale's web font, and the Fumadocs provider with the direction, the
 *          locale's interface strings and a language switch that keeps the reader on the same page.
 * Boundary: a constant; the emitted file reads only `app/site.json` and the site's own modules. Emitted only when the
 *           DocsConfig sets `locales`; a single-language site keeps `ROOT_TEMPLATE`. The language switch's accessible
 *           name starts with the language it shows (`English — choose a language`), so the visible text is part of it
 *           (WCAG 2.5.3, axe `label-content-name-mismatch`); it is set through the Fumadocs translation key of the
 *           switch's `aria-label` (`SWITCH_LABEL_KEY` in the emitted file, @fuma-translate's `text(note)(note)` form),
 *           and its action is the locale's own `Choose a language(language switcher)` string (`DOCS_LOCALE_UI`).
 *           The 404 page is in the default locale at every path: one `404.html` serves every unknown path, so the
 *           shell reads the page route's null path (`useRouteLoaderData`) rather than the URL, and the prerendered and
 *           hydrated documents agree on `lang`, `dir` and the interface strings (STA-3395).
 *          The head links the icons drawn from the brand mark (favicon.ico, a 32 PNG, the Apple touch icon) and
 *          the web manifest, and `?q=` opens the search dialog on that query (the home page's SearchAction, STA-3788).
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (Fumadocs docs sites); brand family/i18n/ar-voice.md §7 (RTL); STA-3395.
 */

/** The emitted `app/root.tsx` of a multi-language site. */
export const I18N_ROOT_TEMPLATE = `import "./app.css";

import { RootProvider } from "fumadocs-ui/provider/react-router";
import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useNavigate,
  useRouteLoaderData,
} from "react-router";

import SearchDialog from "./components/search";
import { SearchFromUrl } from "./components/search-from-url";
import { LOCALES, localeOf, switchLocale } from "./lib/locale";
import NotFound from "./routes/not-found";
import site from "./site.json";

const translations = site.translations as Readonly<Record<string, Readonly<Record<string, string>>>>;

// The translation key of the language switch's aria-label in fumadocs-ui (LanguageSelect: "Choose a language" with the
// notes "language switcher" and "aria-label"). Fumadocs names the switch "Choose a language" while it shows the current
// language ("English"), so the visible text is not part of the name (WCAG 2.5.3). The name set here starts with the
// language shown. If a Fumadocs upgrade renames the key, the switch falls back to "Choose a language" and the docs
// accessibility check reports it again.
const SWITCH_LABEL_KEY = "Choose a language(language switcher)(aria-label)";

// The key of the switch's popover heading ("Choose a language"); the locale's own string for it is the switch's action.
const CHOOSE_LANGUAGE_KEY = "Choose a language(language switcher)";

/** The locale's interface strings, with the language switch named by the language it shows, then its action. */
function interfaceStrings(code: string, label: string): Readonly<Record<string, string>> {
  const strings = translations[code] ?? {};
  // The locale's own "choose a language" (Arabic: "اختر اللغة"), else Fumadocs's English. An em dash joins the two in
  // every language: axe drops it when it compares the visible text with the name, while a script's own comma (Arabic
  // "،") would stay glued to the language and break the match.
  const action = strings[CHOOSE_LANGUAGE_KEY] ?? "choose a language";
  return { ...strings, [SWITCH_LABEL_KEY]: label + " — " + action };
}

// The favicon (SVG) for browsers that read one, favicon.ico and a 32 PNG for the rest, the Apple touch icon and the web
// manifest; the icon files are drawn from the brand mark at build time (STA-3788).
export function links() {
  return [
    ...(site.icons === null
      ? []
      : [
          { rel: "icon", href: site.icons.ico, sizes: "32x32" },
          { rel: "icon", href: site.icons.png, type: "image/png", sizes: "32x32" },
        ]),
    ...(site.favicon === null
      ? []
      : [
          site.favicon.endsWith(".svg")
            ? { rel: "icon", href: site.favicon, type: "image/svg+xml" }
            : { rel: "icon", href: site.favicon },
        ]),
    ...(site.icons === null
      ? []
      : [
          { rel: "apple-touch-icon", href: site.icons.appleTouch },
          { rel: "manifest", href: site.icons.manifest },
        ]),
  ];
}

export function Layout({ children }: { readonly children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // The page route answers a null path for the 404 page (routes/page.tsx). Its one 404.html is prerendered at /404, in
  // the default locale, and served at every unknown path, /ar/... included: reading the URL there would hydrate an
  // Arabic shell over English HTML. So the 404 page takes the default locale, wherever it is shown.
  const page = useRouteLoaderData("routes/page") as { readonly path: string | null } | undefined;
  const locale = page?.path === null ? localeOf("/") : localeOf(pathname);
  return (
    <html lang={locale.code} dir={locale.dir} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
        {locale.font === null ? null : <link rel="stylesheet" href={locale.font.href} />}
      </head>
      <body className="flex min-h-screen flex-col">
        <RootProvider
          dir={locale.dir}
          search={{ SearchDialog }}
          i18n={{
            locale: locale.code,
            locales: LOCALES.map((entry) => ({ name: entry.label, locale: entry.code })),
            translations: interfaceStrings(locale.code, locale.label),
            onLocaleChange: (code: string) => navigate(switchLocale(pathname, code)),
          }}
        >
          <SearchFromUrl />
          {children}
        </RootProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: { readonly error: unknown }) {
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  return (
    <div className="mx-auto w-full max-w-[1400px] p-4 pt-16">
      <h1>Something went wrong</h1>
      <p>{isRouteErrorResponse(error) ? error.statusText : "An unexpected error occurred."}</p>
    </div>
  );
}
`;
