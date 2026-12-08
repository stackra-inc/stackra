/**
 * Stackra file contract:
 * Purpose: unit tests of `serveEgressProxy` over a real local server: it refuses to start without a token key; a
 *          request without valid proxy credentials gets 407; a reference with no policy, a host off the allow-list and
 *          a name that resolves to the floor get 403 and an audit entry; an allowed absolute-form request is relayed
 *          through the gateway with the credential added and TLS started at the gateway; a `CONNECT` tunnel to an
 *          allowed host relays bytes both ways and is audited once when it closes.
 * Boundary: test only; the global `fetch` and the DNS check are replaced, the tunnel's upstream is a local echo server.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 4).
 */
import { once } from "node:events";
import { request } from "node:http";
import type { Server } from "node:http";
import { createServer } from "node:net";
import type { AddressInfo, Socket } from "node:net";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { MemoryEgressPolicySourceDriver } from "#core/drivers/memory-egress-policy-source.driver";
import { egressProxyToken } from "#core/functions/egress-proxy-token.function";
import { POLICY, egressGateway, stubFetch } from "#core/__tests__/fixtures/egress.fixture";
import { serveEgressProxy } from "#node/functions/serve-egress-proxy.function";

const dns = vi.hoisted(() => ({ floor: false }));

vi.mock("#node/functions/resolves-to-floor.function", () => ({
  resolvesToFloor: async () =>
    dns.floor ? { floor: true } : { floor: false, address: "127.0.0.1" },
}));

const KEY = "test-key";

let server: Server;
let port: number;
let fixture: ReturnType<typeof egressGateway>;

/** The proxy credentials of `reference`. */
async function credentials(reference: string): Promise<string> {
  const token = await egressProxyToken(KEY, reference);
  return `Basic ${Buffer.from(`${reference}:${token}`).toString("base64")}`;
}

/** One absolute-form request through the proxy. */
function viaProxy(url: string, auth?: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const outgoing = request(
      {
        host: "127.0.0.1",
        port,
        method: "GET",
        path: url,
        headers: auth === undefined ? {} : { "proxy-authorization": auth },
      },
      (response) => {
        let body = "";
        response.on("data", (chunk: Buffer) => {
          body += chunk.toString();
        });
        response.on("end", () => resolve({ status: response.statusCode ?? 0, body }));
      },
    );
    outgoing.on("error", reject);
    outgoing.end();
  });
}

beforeEach(async () => {
  dns.floor = false;
  fixture = egressGateway();
  const policies = new MemoryEgressPolicySourceDriver().register("task_7", POLICY);
  server = serveEgressProxy({
    gateway: fixture.gateway,
    policies,
    tokenKey: KEY,
    floorHosts: [],
    maxRequestBytes: 1024,
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  port = (server.address() as AddressInfo).port;
});

afterEach(async () => {
  server.close();
  vi.unstubAllGlobals();
});

describe(serveEgressProxy, () => {
  it("refuses to start without a token key", () => {
    expect(() =>
      serveEgressProxy({
        gateway: fixture.gateway,
        policies: new MemoryEgressPolicySourceDriver(),
        tokenKey: "",
        floorHosts: [],
        maxRequestBytes: 1,
      }),
    ).toThrow(TypeError);
  });

  it("asks for credentials, and refuses an unknown task, a host off the list and a floor name", async () => {
    stubFetch([]);
    expect((await viaProxy("http://api.github.com/user")).status).toBe(407);
    expect((await viaProxy("http://api.github.com/user", "Basic dGFza183Ondyb25n")).status).toBe(
      407,
    );
    expect((await viaProxy("http://api.github.com/user", await credentials("task_x"))).status).toBe(
      403,
    );
    expect((await viaProxy("http://evil.example/", await credentials("task_7"))).status).toBe(403);
    dns.floor = true;
    expect((await viaProxy("http://api.github.com/user", await credentials("task_7"))).status).toBe(
      403,
    );
    expect(fixture.audit.entries.map((entry) => entry.reason)).toEqual([
      "no_policy",
      "not_allowed",
      "floor",
    ]);
  });

  it("relays an allowed request with the credential added and TLS started at the gateway", async () => {
    const seen = stubFetch([() => new Response('{"login":"acme"}', { status: 200 })]);
    const answer = await viaProxy("http://api.github.com/user", await credentials("task_7"));
    expect(answer).toEqual({ status: 200, body: '{"login":"acme"}' });
    expect(seen[0]?.url).toBe("https://api.github.com/user");
    expect(seen[0]?.init.headers).toMatchObject({ authorization: "Bearer secret-token" });
    expect(JSON.stringify(seen[0]?.init.headers)).not.toContain("proxy-authorization");
  });

  it("tunnels CONNECT to an allowed host and audits it when it closes", async () => {
    const echo = createServer((socket) => socket.pipe(socket));
    echo.listen(0, "127.0.0.1");
    await once(echo, "listening");
    const echoPort = (echo.address() as AddressInfo).port;
    const connect = request({
      host: "127.0.0.1",
      port,
      method: "CONNECT",
      path: `registry.npmjs.org:${echoPort}`,
      headers: { "proxy-authorization": await credentials("task_7") },
    });
    connect.end();
    const [response, socket] = (await once(connect, "connect")) as [{ statusCode: number }, Socket];
    expect(response.statusCode).toBe(200);
    socket.write("ping");
    const [data] = (await once(socket, "data")) as [Buffer];
    expect(data.toString()).toBe("ping");
    socket.end();
    await vi.waitFor(() => expect(fixture.audit.entries).toHaveLength(1));
    expect(fixture.audit.entries[0]).toMatchObject({
      method: "CONNECT",
      host: "registry.npmjs.org",
      decision: "allowed",
      bytesOut: 4,
      bytesIn: 4,
    });
    echo.close();
  });
});
