/**
 * Stackra file contract:
 * Purpose: the console shell's service worker: a page load goes to the network first and falls back to the last good
 *          page from this cache when offline, so an installed console still opens (PWA).
 * Boundary: caches same-origin navigations only; the shell and bundle files are immutable, content-hashed and cached
 *           by the browser from the asset store or static host; API calls and the dev sign-in are never cached.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 8, amendment of 2026-12-04); ADR 0437.
 */
const CACHE = "shell-pages-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode !== "navigate" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
        return response;
      })
      .catch(async () => (await caches.match(request)) ?? Response.error()),
  );
});
