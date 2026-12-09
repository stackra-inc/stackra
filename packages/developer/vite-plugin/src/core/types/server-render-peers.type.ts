/**
 * Stackra file contract:
 * Purpose: `ServerRenderPeers`, the imports of the two Vite plugins a server-rendered member needs,
 *          `@cloudflare/vite-plugin` and `@react-router/dev/vite`: optional peers of this package (STA-3932) that
 *          `renderPlugins` loads only for `render: "server"`. A test passes imports that fail as a missing package does.
 * Boundary: a type only; naming the two packages' types installs neither.
 * Runtime: node
 * Governing contract: ADR 0297 (decisions 1 and 2); ADR 0003 (amendment of 2026-12-09); STA-3932.
 */
import type * as CloudflareVitePlugin from "@cloudflare/vite-plugin";
import type * as ReactRouterVite from "@react-router/dev/vite";

/** The imports of the two server-render peers. */
export interface ServerRenderPeers {
  /** Imports the Cloudflare Workers Vite plugin, `@cloudflare/vite-plugin`. */
  readonly cloudflare: () => Promise<typeof CloudflareVitePlugin>;
  /** Imports React Router's framework-mode Vite plugin, `@react-router/dev/vite`. */
  readonly reactRouter: () => Promise<typeof ReactRouterVite>;
}
