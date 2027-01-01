/**
 * Stackra file contract:
 * Purpose: unit tests of `nodeEgressRuntime`: on Node it is defined; `connect` sends to the pinned address whatever
 *          the URL's name resolves to (a name that resolves nowhere reaches a loopback test server), keeps the name in
 *          the `Host` header, sends the method and body, answers status, headers and body, returns a redirect without
 *          following it, gives a HEAD answer no body, and rejects with the signal's reason when the caller aborts.
 * Boundary: test only; the one server is a loopback `node:http` server this test starts, so nothing leaves the
 *           machine. The pinned name `pinned.invalid` is in the reserved `.invalid` zone and never resolves.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decisions 2 and 4).
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

import { nodeEgressRuntime } from "#core/functions/node-egress-runtime.function";

/** What the server saw last. */
const last: { host?: string; method?: string; body?: string } = {};

const server = createServer((request, response) => {
  let body = "";
  request.on("data", (chunk: Buffer) => {
    body += chunk.toString();
  });
  request.on("end", () => {
    Object.assign(last, { host: request.headers.host, method: request.method, body });
    if (request.url === "/redirect") {
      response.writeHead(302, { location: "https://elsewhere.invalid/" }).end();
      return;
    }
    if (request.url === "/slow") return; // never answers
    response.writeHead(201, { "x-reply": "yes", "set-cookie": ["a=1", "b=2"] }).end("created");
  });
});

let port = 0;

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve();
    });
  });
});

/** The runtime, which Node defines. */
function runtime(): NonNullable<ReturnType<typeof nodeEgressRuntime>> {
  const node = nodeEgressRuntime();
  if (node === undefined) throw new Error("expected the Node runtime");
  return node;
}

/** The loopback address the tests pin to. */
const LOOPBACK = { address: "127.0.0.1", family: 4 } as const;

describe(nodeEgressRuntime, () => {
  it("is the node runtime with a resolver", () => {
    expect(runtime().name).toBe("node");
    expect(typeof runtime().resolve).toBe("function");
  });

  it("connects to the pinned address and keeps the name as the Host", async () => {
    const response = await runtime().connect(
      new Request(`http://pinned.invalid:${port}/in?x=1`, { method: "POST", body: "payload" }),
      LOOPBACK,
    );
    expect(response.status).toBe(201);
    expect(response.headers.get("x-reply")).toBe("yes");
    expect(response.headers.get("set-cookie")).toBe("a=1, b=2");
    expect(await response.text()).toBe("created");
    expect(last).toEqual({ host: `pinned.invalid:${port}`, method: "POST", body: "payload" });
  });

  it("returns a redirect without following it, and a HEAD answer without a body", async () => {
    const redirected = await runtime().connect(
      new Request(`http://pinned.invalid:${port}/redirect`),
      LOOPBACK,
    );
    expect(redirected.status).toBe(302);
    expect(redirected.headers.get("location")).toBe("https://elsewhere.invalid/");
    const head = await runtime().connect(
      new Request(`http://pinned.invalid:${port}/`, { method: "HEAD" }),
      LOOPBACK,
    );
    expect(head.status).toBe(201);
    expect(head.body).toBeNull();
  });

  it("rejects with the signal's reason when the caller aborts", async () => {
    const controller = new AbortController();
    const reason = new DOMException("took too long", "TimeoutError");
    const pending = runtime().connect(
      new Request(`http://pinned.invalid:${port}/slow`, { signal: controller.signal }),
      LOOPBACK,
    );
    setTimeout(() => controller.abort(reason), 20);
    await expect(pending).rejects.toBe(reason);
  });
});
