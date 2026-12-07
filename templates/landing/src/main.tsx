/**
 * Stackra file contract:
 * Purpose: the landing shell's browser entry: loads the startup record (inline, a static site's `startup.json`, or a
 *          local one), applies the tenant's theme tokens, reads the page document an edge wrote, loads the bundles
 *          through the page's import map (each registers page documents, home sections, header links and routes),
 *          and mounts the router with the landing chrome around the bundles' routes and the document pages, in the
 *          record's locale, inside the container that binds the experience renderer.
 * Boundary: boots only; the content is the documents', the blocks are `@stackra/experience`'s and the packages'. Bare
 *           specifiers in a bundle resolve through the import map written from `dist/shell.json` (ADR 0436 decision
 *           4). Holds no product identity, no session and no credential: a landing site is public.
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 4 and 12, amendments of 2026-12-04 and 2026-12-08); ADR 0440 (decisions 1,
 *                     3, 4 and 5); ADR 0437 (decisions 2.5 and 3); ADR 0469.
 */
import "./styles/app.css";

import { Container } from "@stackra/container";
import type { Token } from "@stackra/container";
import { ContainerProvider } from "@stackra/container/react";
import { Renderer } from "@stackra/experience/contracts";
import { ReactRendererDriver } from "@stackra/experience/react";
import { I18nConfig } from "@stackra/i18n";
import type { Locale } from "@stackra/i18n";
import { I18nProvider } from "@stackra/i18n/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import { loadBundles } from "#src/boot/load-bundles.function";
import { loadStartupRecord } from "#src/boot/load-startup-record.function";
import { readPageDocument } from "#src/boot/read-page-document.function";
import { LandingLayout } from "#src/components/landing-layout";
import { LandingPage } from "#src/components/landing-page";
import { messagesFor } from "#src/functions/messages-for.function";

const record = await loadStartupRecord(document, "landing", (url) => fetch(url));
const messages = messagesFor(record.locales.default);
// The document an edge wrote is for the path this page was served at, never for a later client-side path.
const edge = { servedPath: window.location.pathname, document: readPageDocument(document) };

if (record.theme?.tokens !== undefined) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = record.theme.tokens;
  document.head.append(link);
}

const { pages, sections, nav, routes, failed } = await loadBundles(
  record.bundles,
  (url) => import(/* @vite-ignore */ url),
  record,
);
// The layout shows each failed bundle's URL; the error itself goes to the developer console, as in the console line.
// oxlint-disable-next-line no-console -- the only channel for a bundle's load error in the browser
for (const { url, error } of failed) console.error(`The bundle ${url} did not load`, error);

const container = await Container.create([], {
  overrides: new Map<Token, object>([
    [Renderer, new ReactRendererDriver()],
    [I18nConfig, new I18nConfig()],
  ]),
});
const locale = record.locales.default as Locale;

const router = createBrowserRouter([
  {
    element: (
      <LandingLayout
        record={record}
        nav={nav}
        failed={failed.map(({ url }) => url)}
        messages={messages}
      />
    ),
    children: [
      ...routes,
      // Every other path is a document page: the edge's, a bundle's seed page, or the not-found state.
      {
        path: "*",
        element: <LandingPage edge={edge} pages={pages} sections={sections} messages={messages} />,
      },
    ],
  },
]);

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");
createRoot(root).render(
  <StrictMode>
    <ContainerProvider container={container}>
      <I18nProvider locale={locale} messages={{}}>
        <RouterProvider router={router} />
      </I18nProvider>
    </ContainerProvider>
  </StrictMode>,
);
