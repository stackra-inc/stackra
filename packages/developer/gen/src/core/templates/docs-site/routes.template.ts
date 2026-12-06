/**
 * Stackra file contract:
 * Purpose: `ROUTES_TEMPLATE`, the `app/routes.ts` of a generated Fumadocs site: the static search index, the site
 *          root, and one catch-all that serves every other page at its path (`index` pages at their folder) and the
 *          404 page. There is no `/404` route of its own: the 404 page is prerendered from `/404` through the
 *          catch-all, so at an unknown path, where the Worker serves that `404.html`, the client router matches the
 *          same route, reuses the prerendered loader data and hydrates the same tree (STA-3395).
 * Boundary: a constant.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (decision 1); STA-2026 (page URLs unchanged); STA-3395 (the 404 page hydrates as itself).
 */

/** The emitted `app/routes.ts`. */
export const ROUTES_TEMPLATE = `import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  route("api/search", "routes/search.ts"),
  // The top-level splat does not match "/", so the root \`index.mdx\` needs its own route on the same page module.
  index("routes/page.tsx", { id: "routes/home" }),
  // Every other page, and the 404 page: a path with no page renders it here (see routes/page.tsx). A separate "/404"
  // route would hydrate wrongly: 404.html is served at unknown paths, which the client matches to this splat, so the
  // prerendered tree and the client tree would come from different routes (React error #418, then the error screen).
  route("*", "routes/page.tsx"),
] satisfies RouteConfig;
`;
