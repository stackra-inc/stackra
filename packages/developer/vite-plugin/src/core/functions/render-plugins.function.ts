/**
 * Stackra file contract:
 * Purpose: `renderPlugins`, the framework plugins of a web member by its render mode: Tailwind v4 always; a
 *          single-page app adds React (Fast Refresh, automatic JSX); a server-rendered member adds the Cloudflare
 *          Workers runtime for the `ssr` environment over gen's `.stackra/wrangler.jsonc` and React Router framework
 *          mode, which brings its own React handling.
 * Boundary: the Worker and React Router plugins load only for a server-rendered member, so a single-page app never
 *           imports them. Both are optional peers of this package (STA-3932): only a server-rendered member installs
 *           them, and with one missing a single error says what to add. Their configuration is gen's files
 *           (`wrangler.jsonc`, `react-router.config.ts`); this function passes no option an author could set.
 * Runtime: node
 * Governing contract: ADR 0297 (decisions 1 and 2: web renders on Workers through React Router framework mode),
 *                     ADR 0165 (Vite with React Router 7 framework mode), ADR 0295 (decision 5), ADR 0003
 *                     (amendment of 2026-12-09: a package one path needs is an optional peer).
 */
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { PluginOption } from "vite";

import { importOptionalPeer } from "#core/functions/import-optional-peer.function";
import type { ServerRenderPeers } from "#core/types/server-render-peers.type";

/** gen's Wrangler config, relative to the member root. */
const WRANGLER_CONFIG = ".stackra/wrangler.jsonc";

/** The packages' own imports. */
const PEERS: ServerRenderPeers = {
  cloudflare: () => import("@cloudflare/vite-plugin"),
  reactRouter: () => import("@react-router/dev/vite"),
};

/** The error message for a missing server-render peer. */
const missing = (name: string): string =>
  `A server-rendered member (render: "server") needs ${name}, an optional peer of @stackra/vite-plugin: add it to this member (\`pnpm add -D ${name}\`), or render the member as a single-page app`;

/**
 * The framework plugins for the render mode.
 *
 * @param isServerRendered - true for `RenderMode.Server` (pages rendered on the Worker).
 * @param peers - loads the two server-render peers; the packages' own imports by default.
 * @throws Error naming the package to add when a server-render peer is not installed.
 * @example
 * await renderPlugins(false); // [react(), tailwindcss()]
 * await renderPlugins(true); // [cloudflare({ viteEnvironment: { name: "ssr" } }), tailwindcss(), reactRouter()]
 */
export async function renderPlugins(
  isServerRendered: boolean,
  peers: ServerRenderPeers = PEERS,
): Promise<PluginOption[]> {
  if (!isServerRendered) return [react(), tailwindcss()];
  const [{ cloudflare }, { reactRouter }] = await Promise.all([
    importOptionalPeer(
      peers.cloudflare,
      "@cloudflare/vite-plugin",
      missing("@cloudflare/vite-plugin"),
    ),
    importOptionalPeer(peers.reactRouter, "@react-router/dev", missing("@react-router/dev")),
  ]);
  return [
    cloudflare({ configPath: WRANGLER_CONFIG, viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    reactRouter(),
  ];
}
