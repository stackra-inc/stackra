/**
 * Stackra file contract:
 * Purpose: unit tests of the network client `serveGuardedCall` hands the call (STA-3968): the adapter's peer address
 *          reaches `execute` as the served options' `client`; an edge-signed address verified under the bound
 *          `EdgeSigningKeys` wins over it; a forged one does not; and the host's `HttpConfig.clientAddressHeader` is read
 *          only when set. The anonymous actor keeps its visitor id; the pipeline keys its limits by the client.
 * Boundary: test only; a stub container binds the keys and the HTTP config, the guard lets every request through.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0217 (amendment of 2026-12-09); ADR 0437 (decision 4).
 */
import { buildConfig } from "@stackra/config";
import type { Container } from "@stackra/container";
import { FORWARDED_CLIENT_HEADER } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { HttpConfig } from "#config/http.config";
import { EdgeSigningKeys } from "#contracts/ports/edge-signing-keys.port";
import { hmacBase64Url } from "#core/functions/hmac-base64url.function";
import { MemoryEdgeSigningKeysDriver } from "#server/drivers/memory-edge-signing-keys.driver";
import { serveGuardedCall } from "#server/functions/serve-guarded-call.function";
import type { ServedCallOptions } from "#server/types/served-call-options.type";

/** A container binding the edge keys and an HTTP config whose trusted proxy header is `header`. */
function containerOf(header = ""): Pick<Container, "get" | "has"> {
  const keys = new MemoryEdgeSigningKeysDriver();
  keys.secrets = ["edge-key"];
  // a host override, as an app writes one (config instances are frozen)
  class HostHttpConfig extends HttpConfig {
    override clientAddressHeader = header;
  }
  const http = buildConfig(HostHttpConfig);
  const bound = new Map<unknown, unknown>([
    [EdgeSigningKeys, keys],
    [HttpConfig, http],
  ]);
  return {
    has: (token: unknown) => bound.has(token),
    get: (token: unknown) => bound.get(token),
  } as unknown as Pick<Container, "get" | "has">;
}

/** The served options an anonymous POST with `headers` reaches the call with. */
async function servedFor(
  headers: Record<string, string>,
  remoteAddress: string | undefined,
  container = containerOf(),
): Promise<ServedCallOptions | undefined> {
  let served: ServedCallOptions | undefined;
  const response = await serveGuardedCall({
    request: new Request("https://api.example.test/waitlist", {
      method: "POST",
      headers,
      body: "{}",
    }),
    path: "/waitlist",
    maxBodyBytes: 1024,
    anonymous: true,
    raw: true,
    container,
    remoteAddress,
    guard: async () => {},
    authenticate: async () => {
      throw new Error("an anonymous call reads no credential");
    },
    execute: async (_input: unknown, _actor: Actor, _request: Request, call) => {
      served = call;
      return Response.json({ ok: true });
    },
  });
  expect(response.status).toBe(200);
  return served;
}

/** The forwarded address an edge Worker signs now under `key`. */
async function signed(address: string, key: string): Promise<string> {
  const seconds = Math.floor(Date.now() / 1000);
  return `${address};${seconds};${await hmacBase64Url(`${address};${seconds}`, key)}`;
}

describe("serveGuardedCall's network client (STA-3968)", () => {
  it("hands the call the adapter's peer address", async () => {
    expect((await servedFor({ "user-agent": "curl/8" }, "198.51.100.4"))?.client).toEqual({
      address: "198.51.100.4",
      userAgent: "curl/8",
    });
  });

  it("prefers a verified edge-signed address and ignores a forged one", async () => {
    const good = await signed("203.0.113.7", "edge-key");
    expect((await servedFor({ [FORWARDED_CLIENT_HEADER]: good }, "10.0.0.1"))?.client).toEqual({
      address: "203.0.113.7",
    });
    const forged = await signed("203.0.113.7", "guessed-key");
    expect((await servedFor({ [FORWARDED_CLIENT_HEADER]: forged }, "10.0.0.1"))?.client).toEqual({
      address: "10.0.0.1",
    });
  });

  it("reads the host's trusted proxy header only when it is configured", async () => {
    const headers = { "x-real-ip": "192.0.2.10" };
    expect((await servedFor(headers, "10.0.0.1"))?.client?.address).toBe("10.0.0.1");
    expect((await servedFor(headers, "10.0.0.1", containerOf("x-real-ip")))?.client?.address).toBe(
      "192.0.2.10",
    );
  });

  it("names no client when no source names one", async () => {
    expect((await servedFor({}, undefined))?.client).toBeUndefined();
  });
});
