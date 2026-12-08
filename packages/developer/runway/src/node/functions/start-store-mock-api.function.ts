/**
 * Stackra file contract:
 * Purpose: `startStoreMockApi({ fixtures, port })`, the mock API the store screenshots are captured against
 *          (STA-3702): a local HTTP server that answers each `METHOD /path` from the app's fixture data
 *          (`StoreMockFixtures`, `assets/store/<app>/mock-api.json`), so every screenshot shows the same demo data and
 *          never needs a live account. A request no fixture answers gets 404 and is recorded in `misses`, so the
 *          capture job can fail instead of shipping a screenshot of an error state.
 * Boundary: binds 127.0.0.1 only (the simulator reaches the host's loopback); serves JSON with permissive CORS for a
 *           web build; the query string is ignored when matching. No secret, no network beyond the loopback.
 * Runtime: node
 * Governing contract: STA-3702; ADR 0441 (as amended: D19, screenshots from the real app with demo data).
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import type { StoreMockApi } from "#node/types/store-mock-api.type";
import type { StoreMockFixtures } from "#node/types/store-mock-fixture.type";

/** The CORS headers every answer carries, so a web build in a browser can read it. */
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

/**
 * Starts the mock API and resolves once it listens.
 *
 * @param input.fixtures - the answers by `METHOD /path`.
 * @param input.port - the port; 0 (the default) picks a free one.
 * @example
 * const api = await startStoreMockApi({ fixtures: { "GET /v1/me": { body: { name: "Demo" } } } });
 * // build the demo-data app against api.url, capture, then:
 * await api.close();
 */
export async function startStoreMockApi(input: {
  readonly fixtures: StoreMockFixtures;
  readonly port?: number | undefined;
}): Promise<StoreMockApi> {
  const misses: string[] = [];
  const server = createServer((request, response) => {
    const method = (request.method ?? "GET").toUpperCase();
    if (method === "OPTIONS") {
      response.writeHead(204, CORS).end();
      return;
    }
    const path = new URL(request.url ?? "/", "http://mock").pathname;
    const key = `${method} ${path}`;
    const fixture = input.fixtures[key];
    if (fixture === undefined) misses.push(key);
    response
      .writeHead(fixture?.status ?? (fixture === undefined ? 404 : 200), {
        ...CORS,
        "content-type": "application/json",
      })
      .end(
        JSON.stringify(fixture === undefined ? { error: `no fixture for ${key}` } : fixture.body),
      );
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(input.port ?? 0, "127.0.0.1", () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    misses,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error === undefined ? resolve() : reject(error)));
      }),
  };
}
