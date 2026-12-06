/**
 * Stackra file contract:
 * Purpose: `I18N_ROOT_TEMPLATE`, the `app/root.tsx` of a generated multi-language Fumadocs site: the document shell
 *          with the page's `lang` and `dir`, the locale's web font, and the Fumadocs provider with the direction, the
 *          locale's interface strings and a language switch that keeps the reader on the same page.
 * Boundary: a constant; the emitted file reads only `app/site.json` and the site's own modules. Emitted only when the
 *           DocsConfig sets `locales`; a single-language site keeps `ROOT_TEMPLATE`. The language switch's accessible
 *           name starts with the language it shows (`English — choose a language`), so the visible text is part of it
 *           (WCAG 2.5.3, axe `label-content-name-mismatch`); it is set through the Fumadocs translation key of the
 *           switch's `aria-label` (`SWITCH_LABEL_KEY` in the emitted file, @fuma-translate's `text(note)(note)` form).
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (Fumadocs docs sites); brand family/i18n/ar-voice.md §7 (RTL).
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
} from "react-router";

import SearchDialog from "./components/search";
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

/** The locale's interface strings, with the language switch named by the language it shows, then its action. */
function interfaceStrings(code: string, label: string): Readonly<Record<string, string>> {
  const strings = translations[code] ?? {};
  // The locale's own "choose a language" (Arabic: "اختر اللغة"), else Fumadocs's English. An em dash joins the two in
  // every language: axe drops it when it compares the visible text with the name, while a script's own comma (Arabic
  // "،") would stay glued to the language and break the match.
  const action = strings["chooseLanguage"] ?? "choose a language";
  return { ...strings, [SWITCH_LABEL_KEY]: label + " — " + action };
}

export function links() {
  return site.favicon === null ? [] : [{ rel: "icon", href: site.favicon }];
}

export function Layout({ children }: { readonly children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const locale = localeOf(pathname);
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
