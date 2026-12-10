/**
 * Stackra file contract:
 * Purpose: unit tests of `answerGatewayAdmit` (STA-3827): an admission without the gateway's signature, with a wrong
 *          or replayed one, or where no key source is bound is one 401 `request_refused`; a signed one with no
 *          credentials and no limits is an empty 200; credentials go to the service's own `CallAuthenticator` and its
 *          verified caller (and an API key's call options) come back; a credential it refuses is the same 401 and an
 *          authenticator outage propagates; a rate limit takes from the bound `RateLimitStore` per caller or per client
 *          address and the first refusal comes back as `limited`; a limit with no store, or a store that throws, lets
 *          the call through as `degraded`; a malformed limit or a body over the cap is refused.
 * Boundary: test only; real Web Crypto, the memory key, nonce and rate-limit drivers, a map container, and
 *           `CallAuthenticator` replaced by a stub (its own tests cover verification).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0209 (amendment of 2026-12-09); STA-3827.
 */
import { MemoryRateLimitStoreDriver } from "@stackra/actions";
import { RateLimitStore } from "@stackra/actions/contracts";
import { ActorKind } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { beforeEach, vi } from "vitest";

import { GatewayHeader } from "#contracts/enums/gateway-header.enum";
import { EdgeNonceStore } from "#contracts/ports/edge-nonce-store.port";
import { EdgeSigningKeys } from "#contracts/ports/edge-signing-keys.port";
import { GATEWAY_CALL } from "#core/constants/gateway-call.constant";
import { signGatewayMessage } from "#core/functions/sign-gateway-message.function";
import { MemoryEdgeNonceStoreDriver } from "#server/drivers/memory-edge-nonce-store.driver";
import { MemoryEdgeSigningKeysDriver } from "#server/drivers/memory-edge-signing-keys.driver";
import { BearerTokenInvalidError } from "#server/errors/bearer-token-invalid.error";
import { answerGatewayAdmit } from "#server/functions/answer-gateway-admit.function";

const authenticate = vi.fn();

vi.mock("#server/services/call-authenticator.service", () => ({
  CallAuthenticator: class {
    authenticate(credentials: unknown) {
      return authenticate(credentials);
    }
  },
}));

const USER = { kind: ActorKind.User, id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w3" };

let next = 0;

/** A container holding `bindings`, by token. */
function containerOf(bindings: Map<unknown, unknown>) {
  return {
    has: (token: unknown) => bindings.has(token),
    get: <T>(token: unknown) => bindings.get(token) as T,
  } as unknown as Parameters<typeof answerGatewayAdmit>[1];
}

/** The bindings of a service whose edge key is `service-key`, with a memory rate-limit store. */
function serviceBindings(): Map<unknown, unknown> {
  const keys = new MemoryEdgeSigningKeysDriver();
  keys.secrets = ["service-key"];
  return new Map<unknown, unknown>([
    [EdgeSigningKeys, keys],
    [EdgeNonceStore, new MemoryEdgeNonceStoreDriver()],
    [RateLimitStore, new MemoryRateLimitStoreDriver()],
  ]);
}

/** An admission request as the gateway sends it, signed under `key`. */
async function admission(
  body: unknown,
  options: { key?: string; raw?: string; unsigned?: boolean } = {},
): Promise<Request> {
  const text = options.raw ?? JSON.stringify(body);
  const timestamp = Math.floor(Date.now() / 1000);
  const nonce = `admit-${String((next += 1)).padStart(12, "0")}`;
  const headers = new Headers({ "content-type": "application/json" });
  if (options.unsigned !== true) {
    headers.set(GatewayHeader.Timestamp, String(timestamp));
    headers.set(GatewayHeader.Nonce, nonce);
    headers.set(
      GatewayHeader.Signature,
      await signGatewayMessage(
        {
          label: GATEWAY_CALL.labels.admit,
          timestamp,
          nonce,
          method: "POST",
          path: GATEWAY_CALL.admitRoute,
          payload: text,
        },
        options.key ?? "service-key",
      ),
    );
  }
  return new Request(`https://billing.gateway.internal${GATEWAY_CALL.admitRoute}`, {
    method: "POST",
    headers,
    body: text,
  });
}

/** A limit of `capacity` calls, refilled slowly. */
const limit = (perCaller: boolean, capacity = 1) => ({
  key: "billing:POST /invoices",
  capacity,
  tokensPerSecond: 0.001,
  perCaller,
  client: "203.0.113.7",
});

beforeEach(() => {
  authenticate.mockReset();
  authenticate.mockResolvedValue({ userID: USER.id, actor: USER });
});

describe("answerGatewayAdmit", () => {
  it("refuses an unsigned, wrongly signed or replayed admission with one generic 401", async () => {
    const container = containerOf(serviceBindings());
    for (const request of [
      await admission({}, { unsigned: true }),
      await admission({}, { key: "other-key" }),
    ]) {
      const answer = await answerGatewayAdmit(request, container);
      expect(answer.status).toBe(401);
      expect(await answer.json()).toEqual({
        code: "request_refused",
        category: "unauthenticated",
        retryable: false,
      });
    }
    const once = await admission({});
    const replay = once.clone();
    expect((await answerGatewayAdmit(once, container)).status).toBe(200);
    expect((await answerGatewayAdmit(replay, container)).status).toBe(401);
  });

  it("refuses every admission when no key source is bound", async () => {
    const answer = await answerGatewayAdmit(await admission({}), containerOf(new Map()));
    expect(answer.status).toBe(401);
  });

  it("answers an empty admission with no credentials and no limits", async () => {
    const answer = await answerGatewayAdmit(await admission({}), containerOf(serviceBindings()));
    expect(answer.status).toBe(200);
    expect(answer.headers.get("cache-control")).toBe("no-store");
    expect(await answer.json()).toEqual({});
    expect(authenticate).not.toHaveBeenCalled();
  });

  it("verifies credentials with the service's authenticator and answers the caller", async () => {
    const call = {
      credential: { kind: "api_key", id: "key_1", scopes: [], publishable: false },
      origin: { kind: "api_key", id: "key_1" },
      sandbox: false,
    };
    authenticate.mockResolvedValueOnce({ userID: USER.id, actor: USER, call });
    const answer = await answerGatewayAdmit(
      await admission({
        credentials: { authorization: "Bearer stackra_sk_x", origin: "https://a.test", extra: 1 },
      }),
      containerOf(serviceBindings()),
    );
    expect(await answer.json()).toEqual({ caller: { actor: USER, call } });
    // only the three credential headers reach the authenticator
    expect(authenticate).toHaveBeenCalledWith({
      authorization: "Bearer stackra_sk_x",
      origin: "https://a.test",
    });
  });

  it("refuses a credential the authenticator refuses and propagates an outage", async () => {
    authenticate.mockRejectedValueOnce(BearerTokenInvalidError.create());
    const refused = await answerGatewayAdmit(
      await admission({ credentials: { authorization: "Bearer bad" } }),
      containerOf(serviceBindings()),
    );
    expect(refused.status).toBe(401);
    authenticate.mockRejectedValueOnce(new Error("issuer unreachable"));
    await expect(
      answerGatewayAdmit(
        await admission({ credentials: { authorization: "Bearer x" } }),
        containerOf(serviceBindings()),
      ),
    ).rejects.toThrow("issuer unreachable");
  });

  it("takes a rate-limit token per client address and answers the first refusal", async () => {
    const container = containerOf(serviceBindings());
    const first = await answerGatewayAdmit(await admission({ limits: [limit(false)] }), container);
    expect(await first.json()).toEqual({});
    const second = await answerGatewayAdmit(await admission({ limits: [limit(false)] }), container);
    const body = (await second.json()) as { limited: { key: string; retryAfterMs: number } };
    expect(body.limited.key).toBe("billing:POST /invoices");
    expect(body.limited.retryAfterMs).toBeGreaterThan(0);
  });

  it("counts a per-caller limit by the verified caller, apart from anonymous clients", async () => {
    const container = containerOf(serviceBindings());
    const signedIn = () =>
      admission({ credentials: { authorization: "Bearer t" }, limits: [limit(true)] });
    expect(await (await answerGatewayAdmit(await signedIn(), container)).json()).toEqual({
      caller: { actor: USER },
    });
    // the same client address, anonymous: its own bucket
    expect(
      await (
        await answerGatewayAdmit(await admission({ limits: [limit(true)] }), container)
      ).json(),
    ).toEqual({});
    const again = (await (await answerGatewayAdmit(await signedIn(), container)).json()) as {
      limited?: unknown;
    };
    expect(again.limited).toBeDefined();
  });

  it("lets the call through as degraded when no store is bound or the store fails", async () => {
    const none = serviceBindings();
    none.delete(RateLimitStore);
    const unbound = await answerGatewayAdmit(
      await admission({ limits: [limit(false)] }),
      containerOf(none),
    );
    expect(await unbound.json()).toEqual({ degraded: true });
    const failing = serviceBindings();
    failing.set(RateLimitStore, { take: () => Promise.reject(new Error("store down")) });
    const failed = await answerGatewayAdmit(
      await admission({ limits: [limit(false)] }),
      containerOf(failing),
    );
    expect(await failed.json()).toEqual({ degraded: true });
  });

  it("refuses a malformed limit, a body that is not JSON and a body over the cap", async () => {
    const container = containerOf(serviceBindings());
    for (const request of [
      await admission({ limits: [{ ...limit(false), capacity: 0 }] }),
      await admission({ limits: "all" }),
      await admission(undefined, { raw: "not json" }),
    ])
      expect((await answerGatewayAdmit(request, container)).status).toBe(401);
    const big = await admission(undefined, { raw: "x".repeat(GATEWAY_CALL.maxAdmitBytes + 1) });
    expect((await answerGatewayAdmit(big, container)).status).toBe(413);
  });
});
