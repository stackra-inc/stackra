/**
 * Stackra file contract:
 * Purpose: `serveSite`, a static server over the prerendered docs site (`.stackra/site/build/client`, written by
 *          `pnpm build`) that answers paths as the `stackra-docs` Worker does (`resolveSitePath`): no trailing slash,
 *          `index.html` per folder, the 404 page for an unknown path. It is the page server of the accessibility suite
 *          (`playwright.config.ts` starts it); run it by hand as `node scripts/serve-site/serve-site.ts [port]` (Node
 *          strips the types; the resolver is imported as `#scripts/serve-site/resolve-site-path`, which `imports` in
 *          package.json maps to its `.ts` file). It is not `wrangler dev`: `wrangler.jsonc` carries no compatibility
 *          date (the deploy renders it from runway.yaml), and workerd is more than a check that only reads files needs.
 * Boundary: GET and HEAD only, on 127.0.0.1 only; reads files under the site folder and nothing else; no cache
 *           headers, no compression, no `/-/version` (the Worker script's one route). It refuses to start, with the
 *           command to run, when the site has not been built.
 * Runtime: node
 * Governing contract: ADR 0514 (the docs Worker and its asset handling); STA-3392 (launch E3, the docs axe check).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { resolveSitePath } from "#scripts/serve-site/resolve-site-path";

/** The content type of each file kind the prerendered site holds; anything else is served as bytes. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

/** The site `pnpm build` prerenders, beside this member's `.stackra/`. */
const DEFAULT_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../.stackra/site/build/client",
);

/**
 * Starts the server on `port` over the site in `root` and returns it once it listens.
 *
 * @param port - the port on 127.0.0.1.
 * @param root - the prerendered site; defaults to `.stackra/site/build/client`.
 * @throws Error when `root` has no `index.html` (the site was not built).
 * @example
 * const server = await serveSite(3720); // http://127.0.0.1:3720/ serves the docs home page
 */
export async function serveSite(port: number, root: string = DEFAULT_ROOT): Promise<Server> {
  if (!existsSync(join(root, "index.html")))
    throw new Error(`No built docs site at ${root}: run \`pnpm build\` in apps/docs first.`);
  const isFile = (file: string): boolean => {
    try {
      return statSync(join(root, file)).isFile();
    } catch {
      return false;
    }
  };
  const server = createServer((request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { allow: "GET, HEAD" }).end();
      return;
    }
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const answer = resolveSitePath(url.pathname, url.search, isFile);
    if (answer.kind === "redirect") {
      response.writeHead(307, { location: answer.location }).end();
      return;
    }
    // The site may have no 404 page; an empty 404 is still the right status.
    const body = isFile(answer.file) ? readFileSync(join(root, answer.file)) : Buffer.alloc(0);
    response.writeHead(answer.status, {
      "content-type":
        CONTENT_TYPES[extname(answer.file).toLowerCase()] ?? "application/octet-stream",
      "content-length": body.length,
    });
    response.end(request.method === "HEAD" ? undefined : body);
  });
  await new Promise<void>((done, fail) => {
    server.once("error", fail);
    server.listen(port, "127.0.0.1", () => done());
  });
  return server;
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.argv[2] ?? process.env["STACKRA_DOCS_PORT"] ?? 3720);
  serveSite(port).then(
    () => process.stdout.write(`docs site on http://127.0.0.1:${port}\n`),
    (error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    },
  );
}
