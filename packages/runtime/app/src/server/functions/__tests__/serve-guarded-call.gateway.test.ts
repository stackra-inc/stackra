/**
 * Stackra file contract:
 * Purpose: tests of `serveGuardedCall` behind a verifying product API gateway (STA-3827), through the real edge guard:
 *          a call carrying the gateway's signed caller runs as that caller (with an API key's call options) and the
 *          service's authenticator is never asked, even beside the caller's `Authorization`; a forged, re-pointed,
 *          stale or replayed envelope, or one with no caller header, is the generic 401 and the call never runs; a
 *          caller header with no signature at all is refused too; the signed host tenant still wins over a vouched
 *          caller of another tenant (403); a call with no gateway header is authenticated in the service as before.
 * Boundary: test only; real Web Crypto signing (`signGatewayMessage`, `signEdgeRequest`) and memory drivers; the
 *           authenticator and the call are spies.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0209 (amendment of 2026-12-09); ADR 0437; STA-3827.
 */
import { createHash } from "node:crypto";

import { ActorKind, Realm } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import type { Container } from "@stackra/container";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { EdgeHeader } from "#contracts/enums/edge-header.enum";
import { GatewayHeader } from "#contracts/enums/gateway-header.enum";
import { GATEWAY_CALL } from "#core/constants/gateway-call.constant";
import { signEdgeRequest } from "#core/functions/sign-edge-request.function";
import { signGatewayMessage } from "#core/functions/sign-gateway-message.function";
import { MemoryEdgeNonceStoreDriver } from "#server/drivers/memory-edge-nonce-store.driver";
import { MemoryEdgeSigningKeysDriver } from "#server/drivers/memory-edge-signing-keys.driver";
import { serveGuardedCall } from "#server/functions/serve-guarded-call.function";
import { EdgeHeaderGuard } from "#server/services/edge-header.guard";

const SECRET = "gateway-and-edge-secret";
const SCOPE_A = "scp_01j9z3k4m5n6p7q8r9s0t1v2aa";
const SCOPE_B = "scp_01j9z3k4m5n6p7q8r9s0t1v2bb";
const MEMBER: Actor = {
  kind: ActorKind.User,
  id: "usr_01j9z3k4m5n6p7q8r9s0t1v2a1" as never,
  realm: Realm.Customer,
};

/** A call's container that binds no resolver chain. */
const NO_CHAIN = {
  has: () => false,
  get: () => {
    throw new Error("this test binds nothing");
  },
} as unknown as Pick<Container, "get" | "has">;

let next = 0;

/** base64url of `value`'s UTF-8 JSON. */
const b64 = (value: unknown): string =>
  btoa(String.fromCodePoint(...new TextEncoder().encode(JSON.stringify(value))))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

/** What a test varies on a call the gateway forwards. */
interface Vouched {
  caller?: unknown;
  key?: string;
  signedPath?: string;
  signedMethod?: string;
  timestamp?: number;
  nonce?: string;
  omit?: GatewayHeader;
  headers?: Record<string, string>;
}

/** A GET of `/orders/ord_1` as the gateway forwards it after verifying `caller`. */
async function vouched(options: Vouched = {}): Promise<Request> {
  const payload = b64(options.caller ?? { actor: MEMBER });
  const timestamp = options.timestamp ?? Math.floor(Date.now() / 1000);
  const nonce = options.nonce ?? `vouched-${String((next += 1)).padStart(12, "0")}`;
  const signature = await signGatewayMessage(
    {
      label: GATEWAY_CALL.labels.actor,
      timestamp,
      nonce,
      method: options.signedMethod ?? "GET",
      path: options.signedPath ?? "/orders/ord_1?page=2",
      payload,
    },
    options.key ?? SECRET,
  );
  const headers = new Headers({
    authorization: "Bearer the-users-own-token",
    [GatewayHeader.Actor]: payload,
    [GatewayHeader.Timestamp]: String(timestamp),
    [GatewayHeader.Nonce]: nonce,
    [GatewayHeader.Signature]: signature,
    ...options.headers,
  });
  if (options.omit !== undefined) headers.delete(options.omit);
  return new Request("https://billing.gateway.internal/orders/ord_1?page=2", { headers });
}

/** The edge headers of a GET of `/orders/ord_1?page=2`, signed for `scope`. */
async function edgeHeaders(scope: string): Promise<Record<string, string>> {
  const input = {
    scope,
    product: "billing",
    surface: "console",
    realm: "staff",
    requestId: `req-${(next += 1)}`,
    timestamp: Math.floor(Date.now() / 1000),
    method: "GET",
    path: "/orders/ord_1?page=2",
    bodyHash: createHash("sha256").update("").digest("hex"),
  };
  return {
    [EdgeHeader.Scope]: scope,
    [EdgeHeader.Product]: input.product,
    [EdgeHeader.Surface]: input.surface,
    [EdgeHeader.Realm]: input.realm,
    [EdgeHeader.RequestId]: input.requestId,
    [EdgeHeader.Timestamp]: String(input.timestamp),
    [EdgeHeader.Signature]: await signEdgeRequest(input, SECRET),
  };
}

/** A call under the real edge guard, sharing one nonce store, with spies on the authenticator and the call. */
function call() {
  const keys = new MemoryEdgeSigningKeysDriver();
  keys.secrets = [SECRET];
  const guard = new EdgeHeaderGuard(keys, new MemoryEdgeNonceStoreDriver());
  const authenticate = vi.fn(async () => ({ actor: MEMBER }));
  const execute = vi.fn(
    async (_input: unknown, actor: Actor, _request: Request, options: unknown) => ({
      actor,
      options: options ?? null,
    }),
  );
  const serve = (request: Request) =>
    serveGuardedCall({
      container: NO_CHAIN,
      request,
      path: "/orders/:orderId",
      maxBodyBytes: 1024,
      anonymous: false,
      raw: true,
      guard: (guarded) => guard.check(guarded),
      authenticate,
      execute,
    });
  return { serve, authenticate, execute };
}

describe("serveGuardedCall behind a verifying gateway", () => {
  it("runs as the caller the gateway signed and never asks the authenticator", async () => {
    const { serve, authenticate, execute } = call();
    const response = await serve(await vouched());
    expect(response.status).toBe(200);
    expect(execute.mock.calls[0]?.[1]).toEqual(MEMBER);
    expect(authenticate).not.toHaveBeenCalled();
  });

  it("hands an API key's call options the gateway signed to the call", async () => {
    const { serve, execute } = call();
    const options = {
      credential: { kind: "api_key", id: "key_1", scopes: ["orders:read"], publishable: false },
      origin: { kind: "api_key", id: "key_1" },
      sandbox: true,
    };
    const client = { kind: ActorKind.ApiClient, id: "prn_1", scopeId: SCOPE_A };
    await serve(await vouched({ caller: { actor: client, call: options } }));
    expect(execute.mock.calls[0]?.[1]).toEqual(client);
    expect(execute.mock.calls[0]?.[3]).toEqual(options);
  });

  it("refuses a forged, re-pointed, stale or incomplete envelope and never runs the call", async () => {
    const now = Math.floor(Date.now() / 1000);
    for (const options of [
      { key: "another-key" },
      { signedPath: "/orders/ord_2?page=2" },
      { signedMethod: "DELETE" },
      { timestamp: now - 3600 },
      { omit: GatewayHeader.Signature },
      { omit: GatewayHeader.Actor },
      { caller: { actor: { kind: "user" } } },
    ] satisfies Vouched[]) {
      const { serve, execute, authenticate } = call();
      const response = await serve(await vouched(options));
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        code: "request_refused",
        category: "unauthenticated",
        retryable: false,
      });
      expect(execute).not.toHaveBeenCalled();
      expect(authenticate).not.toHaveBeenCalled();
    }
  });

  it("refuses a replayed envelope", async () => {
    const { serve } = call();
    const request = await vouched({ nonce: "replayed-nonce-000001" });
    const replay = request.clone();
    expect((await serve(request)).status).toBe(200);
    expect((await serve(replay)).status).toBe(401);
  });

  it("refuses a caller of another tenant than the one the edge signed, with the generic 403", async () => {
    const { serve, execute } = call();
    const response = await serve(
      await vouched({
        caller: { actor: { ...MEMBER, scopeId: SCOPE_B } },
        headers: await edgeHeaders(SCOPE_A),
      }),
    );
    expect(response.status).toBe(403);
    expect(execute).not.toHaveBeenCalled();
  });

  it("authenticates a call with no gateway header in the service, as before", async () => {
    const { serve, authenticate } = call();
    const request = new Request("https://billing.gateway.internal/orders/ord_1", {
      headers: { authorization: "Bearer t" },
    });
    expect((await serve(request)).status).toBe(200);
    expect(authenticate).toHaveBeenCalledOnce();
  });
});
