/**
 * Stackra file contract:
 * Purpose: unit tests of `startStoreMockApi`: a fixture answers its `METHOD /path` with its status and JSON body
 *          (the query string ignored), a preflight gets 204 with CORS, and a request no fixture answers gets 404 and
 *          is recorded in `misses`.
 * Boundary: test only; a real server on the loopback, on a free port, closed after each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3702.
 */
import { describe, expect, it } from "@stackra/testing";

import { startStoreMockApi } from "#node/functions/start-store-mock-api.function";

describe(startStoreMockApi, () => {
  /** The demo data, the same on every screenshot. */
  it("answers each fixture and records every request no fixture answers", async () => {
    const api = await startStoreMockApi({
      fixtures: {
        "GET /v1/me": { body: { name: "Demo Staff", locale: "ar" } },
        "POST /v1/orders": { status: 201, body: { id: "order-1" } },
      },
    });
    try {
      const me = await fetch(`${api.url}/v1/me?expand=scope`);
      expect(me.status).toBe(200);
      expect(await me.json()).toEqual({ name: "Demo Staff", locale: "ar" });

      const order = await fetch(`${api.url}/v1/orders`, { method: "POST", body: "{}" });
      expect(order.status).toBe(201);

      const preflight = await fetch(`${api.url}/v1/me`, { method: "OPTIONS" });
      expect(preflight.status).toBe(204);
      expect(preflight.headers.get("access-control-allow-origin")).toBe("*");

      const missing = await fetch(`${api.url}/v1/unknown`);
      expect(missing.status).toBe(404);
      expect(api.misses).toEqual(["GET /v1/unknown"]);
    } finally {
      await api.close();
    }
  });
});
