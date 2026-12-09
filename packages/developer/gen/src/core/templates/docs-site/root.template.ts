/**
 * Stackra file contract:
 * Purpose: `ROOT_TEMPLATE`, the `app/root.tsx` of a generated Fumadocs site: the document shell, the favicon, the
 *          Fumadocs provider with the static search dialog, and the error boundary that renders the 404 page for a 404
 *          met while navigating (the prerendered 404 page itself is the page route's, STA-3395).
 * Boundary: a constant; the emitted file reads only `app/site.json` and the site's own modules.
 *          The head links the icons drawn from the brand mark (favicon.ico, a 32 PNG, the Apple touch icon) and
 *          the web manifest, and `?q=` opens the search dialog on that query (the home page's SearchAction, STA-3788).
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (decision 1); STA-2026.
 */

/** The emitted `app/root.tsx`. */
export const ROOT_TEMPLATE = `import "./app.css";

import { RootProvider } from "fumadocs-ui/provider/react-router";
import type { ReactNode } from "react";
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import SearchDialog from "./components/search";
import { SearchFromUrl } from "./components/search-from-url";
import NotFound from "./routes/not-found";
import site from "./site.json";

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
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="flex min-h-screen flex-col">
        <RootProvider search={{ SearchDialog }}>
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
