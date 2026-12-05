/**
 * Stackra file contract:
 * Purpose: the console shell's browser entry: loads the startup record (inline, a static surface's `startup.json`, or
 *          a local one), trades a development one-time code for the tab's session (loopback only), applies the
 *          tenant's theme tokens, loads the bundles through the page's import map, mounts the router with the shell
 *          layout (header, the resources' navigation, the sign-in slot) around the bundles' routes, and registers the
 *          service worker that keeps the last good shell offline.
 * Boundary: boots only; screens are the bundles'. Bare specifiers in a bundle resolve through the import map written
 *           from `dist/shell.json` (ADR 0436 decision 4). Holds no product identity and no credential of its own.
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 4 and 8, amendment of 2026-12-04); ADR 0437 (decisions 2.5 and 3); ADR 0469.
 */
import "./styles/app.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import { exchangeDevCode } from "#src/boot/exchange-dev-code.function";
import { loadBundles } from "#src/boot/load-bundles.function";
import { loadStartupRecord } from "#src/boot/load-startup-record.function";
import { presetOf } from "#src/boot/preset-of.function";
import { ShellLayout } from "#src/components/shell-layout";

const record = await loadStartupRecord(document, "console", (url) => fetch(url));
// A preset (a portal, ADR 0436 decision 10) decides the sign-in realm and the chrome; the page styles may key on it.
const preset = presetOf(record);
document.documentElement.dataset["preset"] = record.preset ?? "console";
document.documentElement.dataset["realm"] = record.realm ?? preset.realm;

// Development only in effect: a code is present only when `stackra dev` opened the page on this machine.
const session = await exchangeDevCode(window, (url, init) => fetch(url, init), sessionStorage);

if (record.theme?.tokens !== undefined) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = record.theme.tokens;
  document.head.append(link);
}

const { routes, nav, signIn, failed } = await loadBundles(
  record.bundles,
  (url) => import(/* @vite-ignore */ url),
  { record, session },
);

// The layout shows each failed bundle's URL; the error itself goes to the developer console, as in the OS shell.
// oxlint-disable-next-line no-console -- the only channel for a bundle's load error in the browser
for (const { url, error } of failed) console.error(`The bundle ${url} did not load`, error);

const router = createBrowserRouter([
  {
    element: (
      <ShellLayout
        record={record}
        nav={nav}
        signIn={signIn}
        session={session}
        failed={failed.map(({ url }) => url)}
      />
    ),
    children: [...routes],
  },
]);

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");
createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator)
  void navigator.serviceWorker.register("./sw.js");
